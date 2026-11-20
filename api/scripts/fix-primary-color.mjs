import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()
const result = await prisma.systemConfig.updateMany({
  where: {
    OR: [{ primaryColor: '#f59e0b' }, { primaryColor: '' }],
  },
  data: { primaryColor: '#3075D4' },
})
console.log('primaryColor updated', result.count)
await prisma.$disconnect()
