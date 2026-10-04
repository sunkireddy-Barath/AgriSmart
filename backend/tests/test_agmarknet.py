import pytest

from app.market.agmarknet import AgmarknetProvider, commodity_matches


@pytest.mark.parametrize(
    ("wanted", "reported", "expected"),
    [
        ("Paddy(Dhan)(Common)", "Paddy(Common)", True),
        ("Lentil (Masur)(Whole)", "Lentil(Masur)(Whole)", True),
        ("Tomato", "tomato", True),
        ("Mustard", "Mustard Oil", False),
        ("Black Gram (Urd Beans)(Whole)", "Black Gram Dal(Urd Dal)", False),
        ("Maize", "Wheat", False),
    ],
)
def test_commodity_matching(wanted, reported, expected):
    assert commodity_matches(wanted, reported) is expected


REPORT = {
    "success": True,
    "commodityGroups": [
        {
            "commodities": [
                {
                    "commodityName": "Tomato",
                    "markets": [
                        {
                            "marketCenter": "Salem",
                            "data": [
                                {"variety": "Deshi", "minimumPrice": 1000, "maximumPrice": 1400,
                                 "modalPrice": 1200, "unitOfPrice": "Rs./Quintal"},
                                {"variety": "Bad", "minimumPrice": 900, "maximumPrice": 100,
                                 "modalPrice": 500, "unitOfPrice": "Rs./Quintal"},
                                {"variety": "Nut", "minimumPrice": 10, "maximumPrice": 20,
                                 "modalPrice": 15, "unitOfPrice": "Rs./1000 Nuts"},
                            ],
                        }
                    ],
                },
                {"commodityName": "Onion", "markets": []},
            ]
        }
    ],
}


async def test_fetch_parses_and_drops_unusable_rows(monkeypatch):
    provider = AgmarknetProvider()

    async def fake_get(path, params):
        if path == "/location/state":
            return {"pagination": {"total_pages": 1},
                    "states": [{"id": 7, "state_name": "Tamil Nadu"}]}
        return REPORT

    monkeypatch.setattr(provider, "_get", fake_get)
    prices = await provider.fetch(commodity="Tomato", state="tamil nadu")
    assert [(p.market, p.modal_price, p.state) for p in prices] == [("Salem", 1200.0, "Tamil Nadu")]
    assert await provider.fetch(commodity="Tomato", state="Atlantis") == []


async def test_no_report_in_lookback_window_means_no_prices(monkeypatch):
    provider = AgmarknetProvider()

    async def fake_get(path, params):
        if path == "/location/state":
            return {"pagination": {"total_pages": 1},
                    "states": [{"id": 7, "state_name": "Tamil Nadu"}]}
        return None

    monkeypatch.setattr(provider, "_get", fake_get)
    assert await provider.fetch(commodity="Tomato", state="Tamil Nadu") == []


def test_market_names_are_tidied():
    from app.market.agmarknet import _clean

    assert _clean("Kovilpatti(Uzhavar Sandhai )") == "Kovilpatti (Uzhavar Sandhai)"
    assert _clean("  Salem   APMC ") == "Salem APMC"
