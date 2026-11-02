export const MANUFACTURERS: Record<string, string[]> = {
  Toyota: ['Camry', 'Corolla', 'Land Cruiser', 'Hilux', 'RAV4', 'Prado', 'Yaris'],
  Honda: ['Civic', 'Accord', 'CR-V', 'City', 'Pilot'],
  Nissan: ['Altima', 'Patrol', 'X-Trail', 'Sunny', 'Navara'],
  Hyundai: ['Elantra', 'Tucson', 'Santa Fe', 'Accent', 'Creta'],
  Kia: ['Sportage', 'Sorento', 'Cerato', 'Seltos', 'Carnival'],
  Ford: ['F-150', 'Explorer', 'Mustang', 'Edge', 'Ranger'],
  Chevrolet: ['Tahoe', 'Silverado', 'Malibu', 'Traverse', 'Spark'],
  BMW: ['3 Series', '5 Series', 'X3', 'X5', '7 Series'],
  Mercedes: ['C-Class', 'E-Class', 'GLE', 'GLC', 'S-Class'],
  Lexus: ['ES', 'RX', 'LX', 'NX', 'IS'],
  Mazda: ['CX-5', 'Mazda3', 'CX-9', 'Mazda6'],
  Mitsubishi: ['Pajero', 'Lancer', 'Outlander', 'ASX'],
  GMC: ['Yukon', 'Sierra', 'Terrain', 'Acadia'],
  Volkswagen: ['Golf', 'Passat', 'Tiguan', 'Touareg'],
  Audi: ['A4', 'A6', 'Q5', 'Q7', 'A3'],
}

export const MANUFACTURER_LIST = Object.keys(MANUFACTURERS).sort()
