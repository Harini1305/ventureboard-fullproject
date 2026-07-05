"""
Create two distinct startup pitch deck PDFs for end-to-end testing.
"""
import fitz
import os

# ─────────────────────────────────────────────────────────────────
# PITCH DECK 1 – AI Healthcare startup
# ─────────────────────────────────────────────────────────────────
PITCH_1 = """MediScan AI – Transforming Medical Imaging Diagnosis

MediScan AI is an AI-powered diagnostic platform built for radiologists and hospital networks.

Problem:
Radiologists worldwide face extreme workload pressure, with burnout rates exceeding 60%. Manual image review is slow and prone to missed diagnoses. Hospitals lose an estimated $28 billion annually due to diagnostic delays and misdiagnoses.

Solution:
MediScan AI deploys deep learning convolutional neural network models trained on 50 million anonymized medical images to detect cancer, fractures, and cardio-pulmonary conditions with 98.2% accuracy — outperforming average radiologist accuracy of 88.4%.

Business Model:
Enterprise SaaS B2B targeting hospital networks, radiology centers, and telemedicine providers. Annual contract licensing with per-scan pricing tiers.

Revenue Model:
Subscription licensing starting at $120,000 per hospital per year, plus $0.80 per scan processed. Projected Year 1 revenue of $4.2 million from 35 signed hospital contracts.

Target Market:
Primary customers are hospital networks with 200+ beds in the US, EU, and Southeast Asia. Total addressable market of $38 billion in medical imaging AI by 2028.

Technology:
Built on PyTorch and custom transformer vision models. DICOM-compatible integration with existing PACS systems. HIPAA-compliant cloud infrastructure on AWS with on-premise deployment options. FDA 510(k) clearance obtained for 3 imaging modalities.

Unique Value Proposition:
MediScan AI is the only radiology AI with FDA clearance across CT, MRI, and X-ray simultaneously. Integration with existing PACS reduces deployment time to under 72 hours versus 6 months for competitors.

Competitors:
Aidoc, Zebra Medical Vision, Enlitic, and traditional PACS vendors like Philips IntelliSpace.

Funding Required:
$12 million Series A to fund clinical deployment in 200 new hospital sites, expand FDA clearance to 5 additional imaging modalities, and grow the engineering team from 18 to 45 engineers.

Market Traction:
35 signed hospital contracts generating $1.8M ARR. 2.3 million scans processed to date. 94% customer retention after Year 1. Partnerships with Johns Hopkins and Mayo Clinic for clinical validation.
"""

# ─────────────────────────────────────────────────────────────────
# PITCH DECK 2 – Green Energy / CleanTech startup
# ─────────────────────────────────────────────────────────────────
PITCH_2 = """SolarGrid Pro – Decentralizing Renewable Energy Distribution

SolarGrid Pro is a marketplace platform connecting distributed solar energy producers with commercial energy consumers.

Problem:
Small solar farm operators and commercial businesses both lose money due to grid inefficiencies. Businesses pay 30–50% premium for green energy certificates that don't represent real-time renewable power, while independent solar producers struggle to sell surplus energy at fair market prices.

Solution:
SolarGrid Pro operates a real-time peer-to-peer energy marketplace using blockchain-based energy contracts. Commercial buyers purchase verified green kilowatt-hours directly from local solar producers at transparent, dynamic prices — cutting costs by 22% versus utility rates.

Business Model:
Two-sided marketplace model. Producers list solar capacity; businesses place energy purchase orders. SolarGrid Pro earns a 4% platform transaction fee on every energy contract executed.

Revenue Model:
Transaction-based fee model. With $180 million in energy volume projected for Year 2, platform revenue reaches $7.2 million. Additional $1.4 million from premium data analytics subscriptions for grid operators and utilities.

Target Market:
Commercial and industrial energy buyers consuming 500 MWh or more annually. Independent solar producers with 1–50 MW of installed capacity in the US Sun Belt and European solar markets. TAM of $220 billion in commercial electricity procurement by 2030.

Technology:
Ethereum-based smart contracts for automated energy settlement. Real-time IoT sensor integration with solar inverters for production verification. AI-powered demand forecasting engine reduces prediction error to under 3%. Mobile and web marketplace dashboard.

Unique Value Proposition:
SolarGrid Pro is the first regulated energy marketplace to offer real-time provenance tracking of renewable kilowatt-hours through blockchain settlement, ensuring buyers receive actual green energy — not just certificates — at 22% below utility pricing.

Competitors:
LO3 Energy, WePower, traditional utilities like Duke Energy and Enel, and PPA (Power Purchase Agreement) brokers.

Funding Required:
$8 million seed round to expand marketplace operations across 6 US states, achieve FERC market certification, and onboard 500 commercial buyers and 120 solar producers in Year 1.

Market Traction:
Pilot launched in Texas and Arizona with 28 commercial buyers and 14 solar producers. $4.2 million in energy transactions executed to date. Average buyer cost reduction of 19% confirmed. Letters of intent from 3 utilities for grid data partnership.
"""

OUT_DIR = os.path.join(os.path.dirname(__file__), "fixtures")
os.makedirs(OUT_DIR, exist_ok=True)


def make_pdf(text: str, path: str):
    doc = fitz.open()
    page = doc.new_page(width=595, height=842)  # A4
    # wrap text into lines
    x, y, w = 50, 60, 495
    fontsize = 10
    leading = 14
    for raw_line in text.strip().splitlines():
        words = raw_line.split()
        line_buf = ""
        for word in words:
            test = (line_buf + " " + word).strip()
            if fitz.get_text_length(test, fontname="helv", fontsize=fontsize) <= w:
                line_buf = test
            else:
                if y > 800:
                    page = doc.new_page(width=595, height=842)
                    y = 60
                page.insert_text((x, y), line_buf, fontname="helv", fontsize=fontsize)
                y += leading
                line_buf = word
        if line_buf:
            if y > 800:
                page = doc.new_page(width=595, height=842)
                y = 60
            page.insert_text((x, y), line_buf, fontname="helv", fontsize=fontsize)
            y += leading
        y += 2  # paragraph gap
    doc.save(path)
    doc.close()
    print(f"Created: {path}")


if __name__ == "__main__":
    p1 = os.path.join(OUT_DIR, "pitch_mediscan_ai.pdf")
    p2 = os.path.join(OUT_DIR, "pitch_solargrid_pro.pdf")
    make_pdf(PITCH_1, p1)
    make_pdf(PITCH_2, p2)
    print("Done.")
