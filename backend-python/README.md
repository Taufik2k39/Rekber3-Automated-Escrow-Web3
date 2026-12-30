# Rekber3 Backend Python (FastAPI + PostgreSQL)

Komponen backend Python untuk **Automated Escrow Smart Contract Berbasis Blockchain Web3 (Polygon L2)** yang terhubung dengan **PostgreSQL** sesuai struktur folder:

```text
backend-python/
├── controllers/
│   ├── auth_controller.py          # UI-01 (nonce & EIP-191) & UI-02 (profil)
│   ├── escrow_controller.py        # UI-03 s/d UI-08 (Rules 1-3, row-level lock)
│   ├── dispute_controller.py       # UI-09 s/d UI-11 (Rules 4-6 & arbiter quorum)
│   └── architecture_controller.py  # 5 lapisan arsitektur, tokenomics RKB3, event feed
├── models/
│   ├── database.py                 # Engine & sesi PostgreSQL (SQLAlchemy 2.0 + psycopg3)
│   ├── entities.py                 # ORM User, AuthNonce, EscrowOrder, EscrowEvent, DisputeResolution
│   └── schemas.py                  # Validasi request/response Pydantic v2
├── middleware/
│   ├── auth.py                     # Verifikasi Bearer JWT, EIP-191 & guard Resolver
│   └── security.py                 # CORS allowlist, security headers, rate limit, error handler
├── route/
│   ├── auth_routes.py              # /api/v1/auth/*
│   ├── escrow_routes.py            # /api/v1/escrows/*
│   ├── dispute_routes.py           # /api/v1/disputes/*
│   └── system_routes.py            # /api/v1/system/*
├── main.py                         # Entry point FastAPI
├── schema.sql                      # DDL PostgreSQL lengkap dengan constraint CHECK
├── requirements.txt
└── .env.example
```

## Cara Menjalankan (Lokal / Server Python)

1. Buat virtual environment & instal dependensi:
   ```bash
   python -m venv .venv
   source .venv/bin/activate  # Windows: .venv\Scripts\activate
   pip install -r requirements.txt
   ```
2. Salin `.env.example` menjadi `.env` dan isi kredensial PostgreSQL + `JWT_SECRET`.
3. Buat tabel di PostgreSQL:
   ```bash
   psql -h "$POSTGRES_HOST" -U "$POSTGRES_USER" -d "$POSTGRES_DB" -f schema.sql
   ```
4. Jalankan server FastAPI:
   ```bash
   uvicorn main:app --host 0.0.0.0 --port 8000 --reload
   ```
5. Dokumentasi interaktif Swagger UI tersedia di `http://localhost:8000/docs`.
