--
-- PostgreSQL database dump
--

-- Dumped from database version 17.4 (Debian 17.4-1.pgdg120+2)
-- Dumped by pg_dump version 17.5

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET transaction_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

--
-- Data for Name: User; Type: TABLE DATA; Schema: public; Owner: admin
--

COPY public."User" (id, name) FROM stdin;
sally	Sally Sales
mark	Mark Manager
sydney	Sydney Sales
simon	Simon Sales
frank	Frank Finance
derek	Derek Director
audrey	Audrey Auditor
ian	Ian IT
\.


--
-- Data for Name: Claim; Type: TABLE DATA; Schema: public; Owner: admin
--

COPY public."Claim" (id, "ownerId", "createdAt", "claimType", amount, "incidentDate", status, "approvedById", region, scope) FROM stdin;
claim1	sally	2025-07-17 13:42:07.889	Medical	1200	2024-06-15 00:00:00	SUBMITTED	\N	EMEA	acme
claim2	mark	2025-07-17 13:42:07.889	Dental	800	2024-06-20 00:00:00	APPROVED	derek	EMEA	acme
claim3	simon	2025-07-17 13:42:07.889	Vision	450	2024-07-01 00:00:00	UNDER_REVIEW	\N	NA	acme
claim4	frank	2025-07-17 13:42:07.889	Surgery	35000	2024-05-30 00:00:00	APPROVED	derek	EMEA	acme
claim5	sydney	2025-07-17 13:42:07.889	Prescription	150	2024-07-10 00:00:00	REJECTED	derek	NA	acme
\.


--
-- Data for Name: Expense; Type: TABLE DATA; Schema: public; Owner: admin
--

COPY public."Expense" (id, "ownerId", "createdAt", vendor, region, amount, status, "approvedById", scope) FROM stdin;
expense3	sally	2025-07-17 13:42:07.879	Global Airlines	EMEA	12000	OPEN	\N	acme
expense4	frank	2025-07-17 13:42:07.879	Vortex Solar	EMEA	2421	OPEN	\N	acme
expense5	sally	2025-07-17 13:42:07.879	Vortex Solar	EMEA	2500	REJECTED	frank	acme
expense1	sally	2025-07-17 13:42:07.879	Flux Water Gear	EMEA	500	OPEN	\N	acme
expense2	ian	2025-07-17 13:42:07.879	Vortex Solar	EMEA	2500	APPROVED	frank	acme
expense6	audrey	2025-07-17 13:42:07.879	Pencils & Co	EMEA	20	APPROVED	frank	acme
expense7	simon	2025-07-17 13:42:07.879	Pencils & Co	NA	20	OPEN	\N	acme
expense8	simon	2025-07-17 13:42:07.879	Pens & Ink	NA	60000	OPEN	\N	acme
\.


--
-- Data for Name: Loan; Type: TABLE DATA; Schema: public; Owner: admin
--

COPY public."Loan" (id, "ownerId", "createdAt", "loanType", amount, "interestRate", term, status, "approvedById", region, scope) FROM stdin;
loan1	sally	2025-07-17 13:42:07.886	Personal Loan	25000	5.5	36	PENDING	\N	EMEA	acme
loan2	mark	2025-07-17 13:42:07.886	Business Loan	75000	6.2	60	APPROVED	derek	EMEA	acme
loan3	simon	2025-07-17 13:42:07.886	Car Loan	35000	4.8	48	PENDING	\N	NA	acme
loan4	frank	2025-07-17 13:42:07.886	Mortgage	450000	3.5	360	APPROVED	derek	EMEA	acme
loan5	sydney	2025-07-17 13:42:07.886	Student Loan	15000	4.2	120	REJECTED	derek	NA	acme
\.


--
-- Data for Name: Patient; Type: TABLE DATA; Schema: public; Owner: admin
--

COPY public."Patient" (id, "ownerId", "createdAt", "patientName", "patientId", "dateOfBirth", gender, "phoneNumber", email, address, status, "assignedDoctor", hospital, "medicalCondition", "admissionDate", "approvedById", region, scope) FROM stdin;
patient1	sally	2025-07-17 13:42:07.882	Alice Johnson	P001	1985-03-15 00:00:00	Female	+44-20-1234-5678	alice.johnson@example.com	123 Health St, London, UK	ACTIVE	Dr. Smith	London General Hospital	ROUTINE	2024-07-01 00:00:00	\N	EMEA	acme
patient2	mark	2025-07-17 13:42:07.882	Bob Wilson	P002	1978-09-22 00:00:00	Male	+44-20-9876-5432	bob.wilson@example.com	456 Care Ave, Manchester, UK	ACTIVE	Dr. Johnson	Manchester Medical Center	CRITICAL	2024-06-28 00:00:00	derek	EMEA	acme
patient3	simon	2025-07-17 13:42:07.882	Carol Davis	P003	1990-12-10 00:00:00	Female	+1-555-123-4567	carol.davis@example.com	789 Wellness Blvd, New York, NY	DISCHARGED	Dr. Brown	NY Presbyterian Hospital	ROUTINE	2024-06-15 00:00:00	\N	NA	acme
patient4	frank	2025-07-17 13:42:07.882	David Miller	P004	1965-07-05 00:00:00	Male	+44-20-5555-7777	david.miller@example.com	321 Recovery Rd, Birmingham, UK	ACTIVE	Dr. Wilson	Birmingham Health Center	CRITICAL	2024-07-05 00:00:00	derek	EMEA	acme
patient5	sydney	2025-07-17 13:42:07.882	Emma Taylor	P005	1992-11-18 00:00:00	Female	+1-555-987-6543	emma.taylor@example.com	654 Healing Way, Los Angeles, CA	ACTIVE	Dr. Garcia	LA Medical Center	ROUTINE	2024-07-08 00:00:00	\N	NA	acme
\.


--
-- Data for Name: Transaction; Type: TABLE DATA; Schema: public; Owner: admin
--

COPY public."Transaction" (id, "ownerId", "createdAt", "transactionType", amount, currency, description, "accountFrom", "accountTo", status, reference, "approvedById", region, scope) FROM stdin;
transaction1	sally	2025-07-17 13:42:07.893	TRANSFER	5000	USD	Monthly salary transfer	ACC001	ACC002	PENDING	TXN001	\N	EMEA	acme
transaction2	mark	2025-07-17 13:42:07.893	PAYMENT	2500	USD	Invoice payment	ACC003	ACC004	COMPLETED	TXN002	derek	EMEA	acme
transaction3	simon	2025-07-17 13:42:07.893	WITHDRAWAL	1200	USD	ATM withdrawal	ACC005	ATM001	PENDING	TXN003	\N	NA	acme
transaction4	frank	2025-07-17 13:42:07.893	DEPOSIT	150000	USD	Large deposit	EXT001	ACC006	COMPLETED	TXN004	derek	EMEA	acme
transaction5	sydney	2025-07-17 13:42:07.893	TRANSFER	800	USD	Utility bill payment	ACC007	ACC008	FAILED	TXN005	\N	NA	acme
\.


--
-- Data for Name: _prisma_migrations; Type: TABLE DATA; Schema: public; Owner: admin
--

COPY public._prisma_migrations (id, checksum, finished_at, migration_name, logs, rolled_back_at, started_at, applied_steps_count) FROM stdin;
9c8e8346-fdf8-4362-a1c1-4060229246fe	af2f22e0f3f53704c0e0feae1452dcb687f3e498bce04c172f896aa20ac19692	2025-03-19 11:50:35.532824+00	20250319115035_init	\N	\N	2025-03-19 11:50:35.514363+00	1
f8a78219-b5c9-4068-bee4-e7ad0449ab60	da332baa58b18f8d5c69106c923f955a786c44a687fddd60baecbda7046e5099	2025-07-17 13:42:01.753983+00	20250716201832_add_loan_claim_patient_transaction_models	\N	\N	2025-07-17 13:42:01.723915+00	1
\.


--
-- PostgreSQL database dump complete
--

