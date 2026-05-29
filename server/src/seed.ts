import { PrismaClient } from '@prisma/client';
import { Pool } from 'pg';
import { PrismaPg } from '@prisma/adapter-pg';
import bcrypt from 'bcrypt';
import dotenv from 'dotenv';

dotenv.config();

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

async function main() {
  console.log('Seeding database...');
  
  // 1. Create Admin User
  const password = await bcrypt.hash('admin123', 10);
  const admin = await prisma.user.upsert({
    where: { email: 'admin@omenterprises.com' },
    update: {},
    create: {
      email: 'admin@omenterprises.com',
      password,
      name: 'Om Admin',
      role: 'ADMIN',
    },
  });
  console.log('Admin user created/verified');

  // 2. Create Products
  const productsData = [
    { name: 'Basmati Rice (5kg)', category: 'Rice', costPrice: 400, sellingPrice: 480, stockQuantity: 50, supplierName: 'India Gate' },
    { name: 'Sunflower Oil (1L)', category: 'Oil', costPrice: 90, sellingPrice: 120, stockQuantity: 100, supplierName: 'Fortune' },
    { name: 'Turmeric Powder (500g)', category: 'Spices', costPrice: 120, sellingPrice: 160, stockQuantity: 30, supplierName: 'Everest' },
    { name: 'Aashirvaad Atta (10kg)', category: 'Flour', costPrice: 350, sellingPrice: 420, stockQuantity: 40, supplierName: 'ITC' },
    { name: 'Toor Dal (1kg)', category: 'Pulses', costPrice: 140, sellingPrice: 170, stockQuantity: 60, supplierName: 'Tata Sampann' },
    { name: 'Maggie Noodles (Pack of 4)', category: 'Snacks', costPrice: 45, sellingPrice: 56, stockQuantity: 8, supplierName: 'Nestle' }, // Low stock
  ];

  for (const p of productsData) {
    await prisma.product.create({
      data: p
    });
  }
  console.log('Products created');

  // We could add sales/purchases here, but keeping it simple for now so we don't duplicate on multiple runs easily.
  console.log('Seeding completed.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
