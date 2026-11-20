import { PrismaClient, UserRole } from '@prisma/client'

const prisma = new PrismaClient()

const ownerRole = await prisma.role.findFirst({
  where: { key: UserRole.SUPER_ADMIN },
})
const branchRole = await prisma.role.findFirst({
  where: { key: UserRole.GARAGE_OWNER },
})

if (ownerRole) {
  await prisma.role.update({
    where: { id: ownerRole.id },
    data: {
      name: 'Owner',
      description: 'Multi-workshop owner — Authorized Branch Selection',
    },
  })
}
if (branchRole) {
  await prisma.role.update({
    where: { id: branchRole.id },
    data: {
      name: 'Workshop in-charge',
      description: 'Branch admin — assigned workshop operations only',
    },
  })
}

const ownerEmails = ['superadmin@gmail.com', 'owner@garageone.com']
const branchEmails = ['admin@garageone.com']

for (const email of ownerEmails) {
  const r = await prisma.user.updateMany({
    where: { email },
    data: {
      role: UserRole.SUPER_ADMIN,
      roleId: ownerRole?.id ?? undefined,
    },
  })
  console.log('owner', email, r.count)
}

for (const email of branchEmails) {
  const r = await prisma.user.updateMany({
    where: { email },
    data: {
      role: UserRole.GARAGE_OWNER,
      roleId: branchRole?.id ?? undefined,
      name: 'Workshop In-Charge',
    },
  })
  console.log('branch admin', email, r.count)
}

const users = await prisma.user.findMany({
  select: { email: true, role: true, name: true },
  orderBy: { email: 'asc' },
})
console.table(users)

await prisma.$disconnect()
