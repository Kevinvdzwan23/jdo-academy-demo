"""Optionele Chromium-proef via node scripts/check-restart.mjs --browser."""
import json
import os
import sys
import uuid
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright, expect

def main(base):
    assert urlparse(base).hostname == "127.0.0.1"
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM_BIN") or None)
        visitor = browser.new_context(viewport={"width": 390, "height": 844})
        team = browser.new_context(viewport={"width": 1366, "height": 900})
        client, staff = visitor.new_page(), team.new_page()
        errors = []
        for page in [client, staff]:
            page.on("pageerror", lambda err: errors.append(str(err)))
            page.set_default_timeout(15000)
        client.goto(base)
        client.get_by_role("button", name="Chat openen").click()
        question = "Hoe plan ik een voorbeeldafspraak?"
        client.get_by_role("textbox", name="Typ je vraag").fill(question)
        client.get_by_role("button", name="Verstuur bericht").click()
        expect(client.locator(".chat-messages")).to_contain_text("voorbeeldmoment")
        assert client.evaluate("document.documentElement.scrollWidth <= innerWidth")
        staff.goto(base + "/#medewerkers")
        expect(staff.get_by_role("heading", name="Inloggen als medewerker")).to_be_visible()
        staff.get_by_label("E-mailadres").fill("beheerder@example.org")
        staff.get_by_label("Wachtwoord").fill("fixture")
        staff.get_by_role("button", name="Inloggen", exact=True).click()
        expect(staff.locator(".staff-transcript")).to_contain_text(question)
        staff.get_by_role("button", name="Overnemen", exact=True).click()
        staff.locator("#agent-reply").fill("Ik heb je browsertest ontvangen.")
        staff.get_by_role("button", name="Versturen", exact=True).click()
        expect(staff.locator(".staff-transcript")).to_contain_text("browsertest ontvangen")
        client.reload()
        client.get_by_role("button", name="Chat openen").click()
        expect(client.locator(".chat-messages")).to_contain_text("browsertest ontvangen")
        staff.get_by_label("Telefoonnummer").fill("+31 6 12345678")
        staff.get_by_role("button",name="Nummer opslaan").click()
        staff.locator("#crm-note").fill("Privétest voor de medewerker")
        staff.get_by_role("button", name="Notitie opslaan").click()
        staff.get_by_role("button", name="Taak afronden").click()
        staff.reload()
        expect(staff.locator("#crm-note")).to_have_value("Privétest voor de medewerker")
        expect(staff.get_by_role("button", name="Taak heropenen")).to_be_visible()
        expect(staff.get_by_label("Telefoonnummer")).to_have_value("+31 6 12345678")
        staff.get_by_role("button",name="Terug naar chatbot").click()
        expect(staff.get_by_role("button",name="Overnemen")).to_be_visible()
        client.get_by_label("Typ je vraag").fill("Hoi")
        client.get_by_role("button",name="Verstuur bericht").click()
        expect(client.locator(".chat-messages .message-row.assistant").last).to_contain_text("Waarmee kan ik je helpen")
        state = team.request.get(base + "/api/work?scope=staff").json()
        chat = dict(state["conversations"][-1])
        for key in ["simulated","revision","pendingTurn"]:
            chat.pop(key, None)
        chat["id"] = str(uuid.uuid4())
        chat["note"] = "Geïmporteerde fictieve notitie"
        legacy = json.dumps({"version":2,"conversations":[chat],"active":chat["id"],
                             **{k: state[k] for k in ["kb","settings","categories"]}},ensure_ascii=False)
        exporter = team.new_page()
        exporter.goto(base + "/deel2-export.html")
        exporter.evaluate("(raw) => localStorage.setItem('jdo-academy:demo:v2',raw)", legacy)
        with exporter.expect_download() as export:
            exporter.get_by_role("button", name="Download lokale JSON-export").click()
        assert json.loads(export.value.path().read_text())["active"] == chat["id"]
        staff.get_by_role("button", name="Chatbotinstellingen",exact=True).click()
        staff.get_by_label("JSON-export").set_input_files(str(export.value.path()))
        staff.get_by_role("button", name="Vergelijk gegevens").click()
        staff.get_by_role("button", name="Bevestig import").click()
        expect(staff.get_by_role("status").filter(has_text="Import voltooid").last).to_be_visible()
        after = team.request.get(base + "/api/work?scope=staff").json()
        assert any(c["id"]==chat["id"] and c["note"]==chat["note"] for c in after["conversations"])
        own = visitor.request.get(base + "/api/work?scope=visitor").json()["conversations"]
        assert len(own)==1 and own[0]["note"]=="" and own[0]["id"]!=chat["id"]
        staff.get_by_role("button", name="Gesprekken",exact=False).first.click()
        client.once("dialog",lambda dialog:dialog.accept())
        client.get_by_role("button",name="Chat resetten").click()
        expect(client.locator(".chat-messages .message-row")).to_have_count(1)
        client.reload()
        client.get_by_role("button",name="Chat openen").click()
        expect(client.locator(".chat-messages .message-row")).to_have_count(1)
        staff.get_by_role("tab", name="Voorbeeld",exact=True).click()
        bar=staff.locator(".insights-bar").nth(1)
        label=bar.get_attribute("aria-label").split(":")[0]
        bar.click()
        expect(staff.locator(".insights-detail h3")).to_have_text(label)
        expect(staff.locator(".insights-detail li").first).to_be_visible()
        staff.get_by_role("button", name="Start demosituatie").click()
        staff.get_by_role("button",name="Zelf een gesprek beginnen").click()
        expect(staff.get_by_role("textbox", name="Typ je vraag")).to_be_enabled()
        staff.get_by_role("link", name="Medewerkerspaneel").click()
        staff.get_by_role("button",name="Simuleer 24 uur later").click()
        expect(staff.locator(".staff-transcript")).to_contain_text("24 uur later")
        staff.get_by_role("link",name="Terug naar de website").click()
        staff.get_by_role("button",name="Verder via WhatsApp").click()
        staff.get_by_role("button",name="Open WhatsApp-demo").click()
        staff.get_by_role("button",name="Plan adviesgesprek",exact=True).last.click()
        staff.locator('label[for="slot-0"]').click()
        staff.get_by_label("Voornaam").fill("Demo")
        staff.get_by_label("E-mailadres").fill("demo@example.org")
        staff.get_by_role("button",name="Bevestig voorbeeldafspraak").click()
        expect(staff.locator(".chat-messages")).to_contain_text("Voorbeeldafspraak gekozen")
        assert not errors, errors
        browser.close()
        print("Chromium geslaagd: mobiele chat, apart ingelogd team, overname, herladen, notitie, taak, export/import, grafiekbalk, demosituatie, WhatsApp, voorbeeldboeking en gesimuleerde opvolging.")

if __name__ == "__main__":
    main(sys.argv[1])

