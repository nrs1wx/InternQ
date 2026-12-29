from internq.models import Company, Internship, Person


def test_public_catalog_search_and_filters(client, db):
    owner = Person.objects.create(name="Catalog owner", role="employer")
    company = Company.objects.create(owner=owner, name="Catalog studio")
    Internship.objects.create(company=company, title="Data Intern", field="Data", city="Almaty",
                              description="Analyze data", format="Remote", min_years=0, status="published",
                              requirements=[{"type": "skill", "value": "SQL", "importance": "Required"}])
    response = client.get("/api/v1/public/catalog", {"q": "SQL", "remote": "1", "city": "Almaty"})
    assert response.status_code == 200
    data = response.json()
    assert data["count"] == 1
    assert data["total_internships"] == 1
    assert data["total_companies"] == 1
    assert data["results"][0]["title"] == "Data Intern"
    assert client.get("/api/v1/public/catalog", {"city": "Astana"}).json()["count"] == 0
