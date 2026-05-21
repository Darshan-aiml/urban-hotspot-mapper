import pytest
from app.tasks.clustering import get_category_weight, calculate_max_radius

class DummyReport:
    def __init__(self, latitude, longitude, severity):
        self.latitude = latitude
        self.longitude = longitude
        self.severity = severity

def test_get_category_weight():
    # Verify exact weighting configurations
    assert get_category_weight("industrial smoke") == 1.5
    assert get_category_weight("waste burning") == 1.3
    assert get_category_weight("traffic congestion") == 1.1
    assert get_category_weight("illegal dumping") == 1.2
    assert get_category_weight("energy wastage") == 0.8
    assert get_category_weight("construction dust") == 1.0
    assert get_category_weight("unknown category") == 1.0

def test_calculate_max_radius():
    center_lat = 40.7128
    center_lng = -74.0060

    # Test cases mapping reports with various offsets
    reports = [
        DummyReport(40.7128, -74.0060, 3), # Dist = 0
        DummyReport(40.7138, -74.0050, 4), # Dist ~ sqrt(2) * 0.001 ~ 0.0014 deg ~ 157m
    ]

    radius = calculate_max_radius(center_lat, center_lng, reports)
    # The radius calculations convert degrees using 111320.0 factor
    # Max distance = sqrt((40.7138-40.7128)**2 + (-74.0050 - -74.0060)**2) = sqrt(2e-6) = 0.0014142 degrees
    # 0.0014142 * 111320 = 157.4 meters. Max radius clips between 100m and 1km.
    assert radius >= 100.0
    assert radius <= 1000.0
    assert 150.0 <= radius <= 165.0
