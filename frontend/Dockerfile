FROM node:18-alpine

WORKDIR /app

COPY package*.json ./

RUN npm install

COPY . .

# In docker-compose, we run 'npm run dev' to allow code synchronization and hot reload
CMD ["npm", "run", "dev"]
