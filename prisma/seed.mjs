import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  const existing = await prisma.shop.findFirst();
  if (existing) {
    console.log("Database already seeded.");
    return;
  }

  const owner = await prisma.user.create({
    data: {
      phone: "+998901234567",
      fullName: "Azizbek Karimov (Egasi)",
      language: "uz",
    },
  });

  const seller = await prisma.user.create({
    data: {
      phone: "+998909876543",
      fullName: "Madina (Sotuvchi)",
      language: "uz",
    },
  });

  const shop = await prisma.shop.create({
    data: {
      name: "Baraka Market (Demo)",
      ownerId: owner.id,
      isDemo: true,
      trialEndsAt: new Date(Date.now() + 24 * 86400000),
      subscriptionStatus: "trial",
    },
  });

  await prisma.user.updateMany({
    where: { id: { in: [owner.id, seller.id] } },
    data: { activeShopId: shop.id },
  });

  await prisma.shopMember.createMany({
    data: [
      { shopId: shop.id, userId: owner.id, role: "owner", status: "active" },
      { shopId: shop.id, userId: seller.id, role: "seller", status: "active" },
    ],
  });

  const now = Date.now();
  const day = 86400000;

  const customers = await Promise.all([
    prisma.customer.create({
      data: {
        shopId: shop.id,
        name: "Rustam aka (qassob)",
        phone: "+998991221415",
        normalizedPhone: "+998991221415",
        addressNote: "Eski Istiqlol ko'chasi",
        ratingScore: 2,
        ratingSummary: "1 ta kechikkan qarz",
      },
    }),
    prisma.customer.create({
      data: {
        shopId: shop.id,
        name: "Dilshod usta",
        phone: "+998935554433",
        normalizedPhone: "+998935554433",
        addressNote: "Yangi qurilish obyekti",
        ratingScore: 4,
        ratingSummary: "Qisman to'lov qilib kelmoqda",
      },
    }),
    prisma.customer.create({
      data: {
        shopId: shop.id,
        name: "Malika opa",
        phone: "+998977771122",
        normalizedPhone: "+998977771122",
        addressNote: "3-uy, 14-xonadon",
        ratingScore: 5,
        ratingSummary: "Doim vaqtida to'laydi",
      },
    }),
    prisma.customer.create({
      data: {
        shopId: shop.id,
        name: "Jasur haydovchi",
        phone: "+998913332211",
        normalizedPhone: "+998913332211",
        addressNote: "Avtoservis",
        ratingScore: 3,
        ratingSummary: "1 ta kechikkan qarz",
      },
    }),
    prisma.customer.create({
      data: {
        shopId: shop.id,
        name: "Toshkent Ulgurji (Ta'minotchi)",
        phone: "+998712001020",
        normalizedPhone: "+998712001020",
        addressNote: "Chorsu ombori",
        ratingScore: 5,
        ratingSummary: "Asosiy yetkazib beruvchi",
      },
    }),
  ]);

  const d1 = await prisma.debtEntry.create({
    data: {
      shopId: shop.id,
      customerId: customers[0].id,
      direction: "receivable",
      amountMinor: 174000,
      paidMinor: 50000,
      currency: "UZS",
      dueDate: new Date(now - 5 * day),
      itemsNote: "Bodring, pomidor, non va guruch",
      source: "manual",
      status: "active",
      confirmationStatus: "confirmed",
      confirmedAt: new Date(now - 6 * day),
      createdById: owner.id,
    },
  });

  await prisma.payment.create({
    data: {
      shopId: shop.id,
      debtId: d1.id,
      amountMinor: 50000,
      currency: "UZS",
      note: "Qisman to'lov",
      recordedById: seller.id,
    },
  });

  await prisma.debtEntry.create({
    data: {
      shopId: shop.id,
      customerId: customers[1].id,
      direction: "receivable",
      amountMinor: 25000,
      paidMinor: 10000,
      currency: "USD",
      dueDate: new Date(now + 1 * day),
      itemsNote: "Sement va bo'yoq mahsulotlari (bo'lib to'lash)",
      source: "manual",
      status: "active",
      confirmationStatus: "confirmed",
      confirmedAt: new Date(now - 2 * day),
      createdById: owner.id,
    },
  });

  await prisma.debtEntry.create({
    data: {
      shopId: shop.id,
      customerId: customers[2].id,
      direction: "receivable",
      amountMinor: 85000,
      paidMinor: 0,
      currency: "UZS",
      dueDate: new Date(now + 2 * day),
      itemsNote: "Yog', shakar va choy",
      source: "manual",
      status: "active",
      confirmationStatus: "confirmed",
      confirmedAt: new Date(now - 1 * day),
      createdById: seller.id,
    },
  });

  await prisma.debtEntry.create({
    data: {
      shopId: shop.id,
      customerId: customers[3].id,
      direction: "receivable",
      amountMinor: 320000,
      paidMinor: 0,
      currency: "UZS",
      dueDate: new Date(now - 12 * day),
      itemsNote: "Motor moyi va filtr",
      source: "manual",
      status: "active",
      confirmationStatus: "confirmed",
      confirmedAt: new Date(now - 13 * day),
      createdById: owner.id,
    },
  });

  await prisma.debtEntry.create({
    data: {
      shopId: shop.id,
      customerId: customers[4].id,
      direction: "payable",
      amountMinor: 4500000,
      paidMinor: 1500000,
      currency: "UZS",
      dueDate: new Date(now + 6 * day),
      itemsNote: "Haftalik un va yog' partiyasi",
      source: "manual",
      status: "active",
      confirmationStatus: "not_required",
      createdById: owner.id,
    },
  });

  await prisma.auditLog.create({
    data: {
      shopId: shop.id,
      actorId: owner.id,
      action: "SEED_INITIALIZED",
      entityType: "Shop",
      entityId: shop.id,
      metadataJson: JSON.stringify({ note: "Initial demo data" }),
    },
  });

  console.log("Seeded Qarz AI demo data successfully!");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
