const { PrismaClient } = require('@prisma/client')
const prisma = new PrismaClient()

const samples = [
  ['New booking received', 'Customer booked a service for tomorrow morning.', 'info', '/bookings'],
  ['Repair order awaiting parts', 'Brake pads are on backorder.', 'warning', '/repair-orders'],
  ['Low stock: Oil filter OF-204', 'Quantity is at reorder level.', 'alert', '/parts'],
  ['Invoice paid', 'Payment of SAR 1,250 received.', 'success', '/accounting'],
  ['Inspection completed', 'Digital inspection ready for approval.', 'info', '/inspections'],
  ['Job board update', 'Bay 2 marked a job as ready for QC.', 'info', '/job-board'],
  ['Purchase order approved', 'PO-88 approved.', 'success', '/purchase-orders'],
  ['Staff leave request', 'Technician leave submitted.', 'info', '/hr'],
  ['CRM campaign started', 'Spring service reminder is live.', 'info', '/crm'],
  ['System settings updated', 'SMTP configuration saved.', 'success', '/settings/system'],
  ['Weekly report ready', 'Workshop performance report available.', 'info', '/reports'],
  ['Welcome to GarageOne', 'Use the bell for latest updates.', 'info', '/notifications'],
]

async function main() {
  const users = await prisma.user.findMany({
    where: {
      email: {
        in: ['owner@garageone.com', 'advisor@garageone.com', 'superadmin@gmail.com'],
      },
    },
    select: { id: true, tenantId: true, email: true },
  })

  for (const u of users) {
    const count = await prisma.inAppNotification.count({ where: { userId: u.id } })
    if (count > 0) {
      console.log('skip', u.email, count)
      continue
    }
    await prisma.inAppNotification.createMany({
      data: samples.map(([title, body, type, link], i) => ({
        tenantId: u.tenantId,
        userId: u.id,
        title,
        body,
        type,
        link,
        readAt: i > 7 ? new Date() : null,
        createdAt: new Date(Date.now() - i * 36e5),
      })),
    })
    console.log('seeded', u.email)
  }
}

main()
  .catch((e) => {
    console.error(e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
