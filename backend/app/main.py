import asyncio
import json
import logging
import os
from contextlib import asynccontextmanager
from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from sqlalchemy import text
import redis.asyncio as aioredis

from app.api.v1.api import api_router
from app.core.config import settings
from app.core.websocket import manager
from app.db.base import Base
from app.db.session import engine

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
)
logger = logging.getLogger(__name__)


async def redis_pubsub_listener():
    """
    Subscribes to Redis updates channel and broadcasts messages to all websocket clients.
    Allows worker containers to push real-time updates back to the API/users.
    """
    logger.info("Starting Redis Pub/Sub listener...")
    while True:
        try:
            redis_client = aioredis.from_url(settings.REDIS_URL)
            pubsub = redis_client.pubsub()
            await pubsub.subscribe("carbon_updates")
            
            logger.info("Subscribed to Redis channel 'carbon_updates'")
            async for message in pubsub.listen():
                if message and message["type"] == "message":
                    try:
                        data = json.loads(message["data"])
                        await manager.broadcast(data)
                    except Exception as e:
                        logger.error(f"Error parsing or broadcasting message: {e}")
        except asyncio.CancelledError:
            logger.info("Redis Pub/Sub listener task cancelled")
            break
        except Exception as e:
            logger.error(f"Redis Pub/Sub connection failed: {e}. Retrying in 5 seconds...")
            await asyncio.sleep(5)


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup actions
    logger.info("Initializing database and enabling PostGIS...")
    try:
        async with engine.begin() as conn:
            # Enable PostGIS if not enabled
            await conn.execute(text("CREATE EXTENSION IF NOT EXISTS postgis;"))
            # Generate all tables defined in models
            await conn.run_sync(Base.metadata.create_all)
        logger.info("Database tables initialized successfully.")
    except Exception as e:
        logger.error(f"Database initialization failed: {e}")

    # Ensure uploads directory exists
    os.makedirs(settings.UPLOAD_DIR, exist_ok=True)

    # Start the background task to listen to Redis updates
    pubsub_task = asyncio.create_task(redis_pubsub_listener())

    yield
    
    # Shutdown actions
    logger.info("Stopping Redis Pub/Sub listener...")
    pubsub_task.cancel()
    await engine.dispose()


app = FastAPI(
    title=settings.PROJECT_NAME,
    lifespan=lifespan,
    openapi_url=f"{settings.API_V1_STR}/openapi.json",
)

# CORS Middleware setup
if settings.BACKEND_CORS_ORIGINS:
    app.add_middleware(
        CORSMiddleware,
        allow_origins=[str(origin) for origin in settings.BACKEND_CORS_ORIGINS],
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

# Serve static report media uploads
os.makedirs(settings.UPLOAD_DIR, exist_ok=True)
app.mount("/uploads", StaticFiles(directory=settings.UPLOAD_DIR), name="uploads")

# Include all API v1 endpoints
app.include_router(api_router, prefix=settings.API_V1_STR)


# WebSocket router for real-time map updates
@app.websocket(f"{settings.API_V1_STR}/ws")
async def websocket_endpoint(websocket: WebSocket):
    await manager.connect(websocket)
    logger.info("New WebSocket client connected.")
    try:
        # Keep connection open and listen for heartbeat ping or disconnects
        while True:
            # Clients can send heartbeat messages
            data = await websocket.receive_text()
            if data == "ping":
                await websocket.send_text("pong")
    except WebSocketDisconnect:
        manager.disconnect(websocket)
        logger.info("WebSocket client disconnected.")
    except Exception as e:
        manager.disconnect(websocket)
        logger.error(f"WebSocket client error: {e}")
