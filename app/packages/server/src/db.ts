import { execFile } from "node:child_process";
import { promisify } from "node:util";

import logger from "./logger";

const execFileAsync = promisify(execFile);

import { resolve } from "node:path";
import {
	AuthTypes,
	Connector,
	IpAddressTypes,
} from "@google-cloud/cloud-sql-connector";
import { PrismaPg } from "@prisma/adapter-pg";
import { AI_ENABLED } from "./ai/openai";
import { addDocumentsToChroma, resetChroma } from "./ai/vector-store";
import { PrismaClient } from "./generated/prisma/client";
import { keycloakClient } from "./keycloak/keycloak";
import { seedData } from "./seed-data";

export async function restoreInitialData() {
	await prisma.expense.deleteMany({});
	await prisma.patient.deleteMany({});
	await prisma.loan.deleteMany({});
	await prisma.claim.deleteMany({});
	await prisma.transaction.deleteMany({});

	await prisma.user.deleteMany({});

	await prisma.user.createMany({
		data: seedData.user,
	});

	await prisma.expense.createMany({
		data: seedData.expense,
	});

	await prisma.patient.createMany({
		data: seedData.patient,
	});

	await prisma.loan.createMany({
		data: seedData.loan,
	});

	await prisma.claim.createMany({
		data: seedData.claim,
	});

	await prisma.transaction.createMany({
		data: seedData.transaction,
	});

	logger.info("Restored initial data");

	const keycloakRoles = await keycloakClient.getRoles();
	const rolesToRemove = keycloakRoles.filter((r) => r.name.includes("::"));
	console.log({ rolesToRemove });
	for (const role of rolesToRemove) {
		await keycloakClient.deleteRole(role.id);
	}

	await resetVectorStore();
}

export async function resetVectorStore() {
	if (AI_ENABLED) {
		logger.info("Clearing all vector DBs and repopulating...");
		try {
			// Reset all collections
			await resetChroma();

			// Populate expenses
			await populateExpensesVectorStore();

			// Populate loans
			await populateLoansVectorStore();

			// Populate claims
			await populateClaimsVectorStore();

			// Populate patients
			await populatePatientsVectorStore();

			// Populate transactions
			await populateTransactionsVectorStore();

			logger.info("All vector stores populated successfully");
		} catch (e) {
			console.error(e);
			logger.error(e);
		}
	} else {
		// Handle case when AI is disabled
		logger.info("AI is disabled, skipping vector store population");
	}
}

async function populateExpensesVectorStore() {
	const expenses = await prisma.expense.findMany({
		include: {
			approvedBy: true,
			owner: true,
		},
	});
	const documents = expenses.map((d) => {
		const { approvedBy, approvedById, owner, createdAt, ...restMetadata } = d;
		let metadata: Record<string, unknown> = {
			...restMetadata,
			ownerId: owner.id,
			createdAt: createdAt.toISOString(),
		};
		delete metadata.owner;
		if (approvedBy) {
			metadata = {
				...metadata,
				approvedById,
			};
		}

		return {
			id: d.id,
			content: `ID: ${d.id}
Vendor: ${d.vendor}
Amount: ${d.amount}
Region: ${d.region}
Owner: ${d.owner.name}
OwnerId: ${d.ownerId}
Status: ${d.status}
Approved By: ${d.approvedBy?.name}
Approved By Id: ${d.approvedById}
URL: /expenses/${d.id}
Created At: ${d.createdAt.toISOString()}`,
			metadata,
		};
	});

	logger.info(`Adding ${expenses.length} expenses to vector DB`);

	if (documents.length > 0) {
		await addDocumentsToChroma(documents, "expenses");
	}
}

async function populateLoansVectorStore() {
	const loans = await prisma.loan.findMany({
		include: {
			approvedBy: true,
			owner: true,
		},
	});
	const documents = loans.map((d) => {
		const { approvedBy, approvedById, owner, createdAt, ...restMetadata } = d;
		let metadata: Record<string, unknown> = {
			...restMetadata,
			ownerId: owner.id,
			createdAt: createdAt.toISOString(),
		};
		delete metadata.owner;
		if (approvedBy) {
			metadata = {
				...metadata,
				approvedById,
			};
		}

		return {
			id: d.id,
			content: `ID: ${d.id}
Loan Type: ${d.loanType}
Amount: ${d.amount}
Interest Rate: ${d.interestRate}%
Term: ${d.term} months
Region: ${d.region}
Owner: ${d.owner.name}
OwnerId: ${d.ownerId}
Status: ${d.status}
Approved By: ${d.approvedBy?.name}
Approved By Id: ${d.approvedById}
URL: /loans/${d.id}
Created At: ${d.createdAt.toISOString()}`,
			metadata,
		};
	});

	logger.info(`Adding ${loans.length} loans to vector DB`);

	if (documents.length > 0) {
		await addDocumentsToChroma(documents, "loans");
	}
}

async function populateClaimsVectorStore() {
	const claims = await prisma.claim.findMany({
		include: {
			approvedBy: true,
			owner: true,
		},
	});
	const documents = claims.map((d) => {
		const {
			approvedBy,
			approvedById,
			owner,
			createdAt,
			incidentDate,
			...restMetadata
		} = d;
		let metadata: Record<string, unknown> = {
			...restMetadata,
			ownerId: owner.id,
			createdAt: createdAt.toISOString(),
			incidentDate: incidentDate.toISOString(),
		};
		delete metadata.owner;
		if (approvedBy) {
			metadata = {
				...metadata,
				approvedById,
			};
		}

		return {
			id: d.id,
			content: `ID: ${d.id}
Claim Type: ${d.claimType}
Amount: ${d.amount}
Incident Date: ${d.incidentDate.toISOString()}
Region: ${d.region}
Owner: ${d.owner.name}
OwnerId: ${d.ownerId}
Status: ${d.status}
Approved By: ${d.approvedBy?.name}
Approved By Id: ${d.approvedById}
URL: /claims/${d.id}
Created At: ${d.createdAt.toISOString()}`,
			metadata,
		};
	});

	logger.info(`Adding ${claims.length} claims to vector DB`);

	if (documents.length > 0) {
		await addDocumentsToChroma(documents, "claims");
	}
}

async function populatePatientsVectorStore() {
	const patients = await prisma.patient.findMany({
		include: {
			approvedBy: true,
			owner: true,
		},
	});
	const documents = patients.map((d) => {
		const {
			approvedBy,
			approvedById,
			owner,
			createdAt,
			dateOfBirth,
			admissionDate,
			...restMetadata
		} = d;
		let metadata: Record<string, unknown> = {
			...restMetadata,
			ownerId: owner.id,
			createdAt: createdAt.toISOString(),
			dateOfBirth: dateOfBirth.toISOString(),
		};
		if (admissionDate) {
			metadata.admissionDate = admissionDate.toISOString();
		}
		delete metadata.owner;
		if (approvedBy) {
			metadata = {
				...metadata,
				approvedById,
			};
		}

		return {
			id: d.id,
			content: `ID: ${d.id}
Patient Name: ${d.patientName}
Patient ID: ${d.patientId}
Date of Birth: ${d.dateOfBirth.toISOString()}
Gender: ${d.gender}
Phone: ${d.phoneNumber}
Email: ${d.email}
Address: ${d.address}
Status: ${d.status}
Assigned Doctor: ${d.assignedDoctor}
Hospital: ${d.hospital}
Medical Condition: ${d.medicalCondition}
Admission Date: ${d.admissionDate?.toISOString() || "N/A"}
Region: ${d.region}
Owner: ${d.owner.name}
OwnerId: ${d.ownerId}
Approved By: ${d.approvedBy?.name}
Approved By Id: ${d.approvedById}
URL: /patients/${d.id}
Created At: ${d.createdAt.toISOString()}`,
			metadata,
		};
	});

	logger.info(`Adding ${patients.length} patients to vector DB`);

	if (documents.length > 0) {
		await addDocumentsToChroma(documents, "patients");
	}
}

async function populateTransactionsVectorStore() {
	const transactions = await prisma.transaction.findMany({
		include: {
			approvedBy: true,
			owner: true,
		},
	});
	const documents = transactions.map((d) => {
		const { approvedBy, approvedById, owner, createdAt, ...restMetadata } = d;
		let metadata: Record<string, unknown> = {
			...restMetadata,
			ownerId: owner.id,
			createdAt: createdAt.toISOString(),
		};
		delete metadata.owner;
		if (approvedBy) {
			metadata = {
				...metadata,
				approvedById,
			};
		}

		return {
			id: d.id,
			content: `ID: ${d.id}
Transaction Type: ${d.transactionType}
Amount: ${d.amount} ${d.currency}
Description: ${d.description}
Account From: ${d.accountFrom}
Account To: ${d.accountTo}
Status: ${d.status}
Reference: ${d.reference}
Region: ${d.region}
Owner: ${d.owner.name}
OwnerId: ${d.ownerId}
Approved By: ${d.approvedBy?.name}
Approved By Id: ${d.approvedById}
URL: /transactions/${d.id}
Created At: ${d.createdAt.toISOString()}`,
			metadata,
		};
	});

	logger.info(`Adding ${transactions.length} transactions to vector DB`);

	if (documents.length > 0) {
		await addDocumentsToChroma(documents, "transactions");
	}
}

export var prisma: PrismaClient;
var connector: Connector;
export async function disconnectDB() {
	if (prisma) {
		await prisma.$disconnect();
	}
	if (connector) {
		connector.close();
	}
}

export async function connectDB() {
	if (prisma) return;
	if (process.env.CLOUD_SQL_CONNECTION_NAME) {
		console.info(
			`Running in Cloud Run, connecting to Cloud SQL ${process.env.CLOUD_SQL_CONNECTION_NAME} user:${process.env.CLOUD_SQL_USER} db:${process.env.CLOUD_SQL_DATABASE}`,
		);

		const path = resolve(".s.PGSQL.5432"); // postgres-required socket filename

		connector = new Connector();

		await connector.startLocalProxy({
			instanceConnectionName: process.env.CLOUD_SQL_CONNECTION_NAME,
			ipType: IpAddressTypes.PUBLIC,
			authType: AuthTypes.IAM,
			listenOptions: { path },
		});

		// note that the host parameter needs to point to the parent folder of
		// the socket provided in the `path` Connector option, in this example
		// that is going to be the current working directory
		const datasourceUrl = `postgresql://${
			process.env.CLOUD_SQL_USER
		}@localhost/${
			process.env.CLOUD_SQL_DATABASE
		}?host=${process.cwd()}&schema=public&connection_limit=1`;

		const adapter = new PrismaPg({ connectionString: datasourceUrl });
		prisma = new PrismaClient({ adapter });

		// run migrations
		console.info("Migrating database");
		try {
			const { stdout, stderr } = await execFileAsync(
				"./node_modules/prisma/build/index.js",
				["migrate", "deploy"],
				{
					env: {
						...process.env,
						DATABASE_URL: datasourceUrl,
					},
				},
			);
			console.info({ text: stdout });
			if (stderr) {
				console.error({ text: stderr });
			}
		} catch (e) {
			console.error(e);
		}
	} else {
		console.info("Connecting to local Postgres");

		const connectionString = `${process.env.DATABASE_URL}`;

		const adapter = new PrismaPg({ connectionString });
		prisma = new PrismaClient({ adapter });
	}
	console.info("Connected to DB");
	await prisma.$connect();
}
