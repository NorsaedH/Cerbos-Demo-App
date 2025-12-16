import "dotenv/config";

import { PrismaPg } from "@prisma/adapter-pg";

import { PrismaClient } from "../src/generated/prisma/client";
import { seedData } from "../src/seed-data";

const connectionString = process.env["DATABASE_URL"];
if (!connectionString) {
	throw new Error("DATABASE_URL is required");
}

const adapter = new PrismaPg({ connectionString });
const prisma = new PrismaClient({ adapter });

async function main() {
	await prisma.expense.deleteMany({});
	await prisma.patient.deleteMany({});
	await prisma.loan.deleteMany({});
	await prisma.claim.deleteMany({});
	await prisma.transaction.deleteMany({});
	await prisma.user.deleteMany({});

	await prisma.user.createMany({ data: seedData.user });
	await prisma.expense.createMany({ data: seedData.expense });
	await prisma.patient.createMany({ data: seedData.patient });
	await prisma.loan.createMany({ data: seedData.loan });
	await prisma.claim.createMany({ data: seedData.claim });
	await prisma.transaction.createMany({ data: seedData.transaction });
}

await main()
	.then(async () => {
		await prisma.$disconnect();
	})
	.catch(async (error) => {
		await prisma.$disconnect();
		throw error;
	});

