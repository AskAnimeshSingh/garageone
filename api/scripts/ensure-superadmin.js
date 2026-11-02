const { PrismaClient, UserRole } = require('@prisma/client')
const bcrypt = require('bcryptjs')

async function main() {
  const prisma = new PrismaClient()
  const passwordHash = await bcrypt.hash('password', 10)

  let branch = await prisma.branch.findFirst()
  if (!branch) {
    const tenant = await prisma.tenant.create({ data: { name: 'GarageOne Demo' } })
    branch = await prisma.branch.create({
      data: { name: 'Main Workshop – Riyadh', tenantId: tenant.id },
    })
  }

  const user = await prisma.user.upsert({
    where: { email: 'superadmin@gmail.com' },
    update: {
      passwordHash,
      name: 'System Super Admin',
      role: UserRole.SUPER_ADMIN,
      isActive: true,
      tenantId: branch.tenantId,
      branchId: branch.id,
    },
    create: {
      email: 'superadmin@gmail.com',
      passwordHash,
      name: 'System Super Admin',
      role: UserRole.SUPER_ADMIN,
      isActive: true,
      tenantId: branch.tenantId,
      branchId: branch.id,
    },
  })

  console.log({
    id: user.id,
    email: user.email,
    role: user.role,
    isActive: user.isActive,
  })
  await prisma.$disconnect()
}

main().catch(async (e) => {
  console.error(e)
  process.exit(1)
})
