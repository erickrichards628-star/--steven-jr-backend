import { PrismaClient, RoleCode } from '@prisma/client';
import * as bcrypt from 'bcryptjs';

const prisma = new PrismaClient();
const image = (id: number) => `https://images.pexels.com/photos/${id}/pexels-photo-${id}.jpeg`;

const categories = [
  ['Living Room', 'living-room', 'Sofas, sectionals, coffee tables, and entertainment units.', image(276583), 'Sofa'],
  ['Bedroom', 'bedroom', 'Beds, nightstands, dressers, and wardrobes.', image(164595), 'BedDouble'],
  ['Dining', 'dining', 'Dining tables, chairs, and buffets.', image(667829), 'UtensilsCrossed'],
  ['Office', 'office', 'Desks, chairs, and storage for productive workspaces.', image(3757132), 'Briefcase'],
  ['Kitchen', 'kitchen', 'Kitchen islands, carts, and storage solutions.', image(1090638), 'CookingPot'],
  ['Outdoor', 'outdoor', 'Patio sets, loungers, and outdoor dining furniture.', image(1648776), 'Trees'],
  ['Luxury Collection', 'luxury-collection', 'Exclusive, handcrafted pieces for discerning collectors.', image(1866149), 'Crown'],
  ['Hotel Furniture', 'hotel-furniture', 'Commercial-grade furniture for hospitality spaces.', image(6307942), 'Building2'],
  ['Office Furniture', 'office-furniture', 'Corporate office solutions and modular workstations.', image(667829), 'Building'],
  ['Sale', 'sale', 'Limited-time offers on premium furniture.', image(2787361), 'Tag'],
  ['Decor', 'decor', 'Lighting, mirrors, rugs, and accent pieces.', image(1112598), 'Lamp'],
  ['Storage', 'storage', 'Shelving, cabinets, and organization solutions.', image(1099831), 'Archive'],
  ['Kids Room', 'kids-room', 'Safe, fun furniture for children and teens.', image(1454806), 'Baby'],
  ['Entryway', 'entryway', 'Console tables, coat racks, and entryway benches.', image(268268), 'DoorOpen'],
  ['Lighting', 'lighting', 'Chandeliers, floor lamps, and table lamps.', image(1721934), 'Lightbulb'],
] as const;

const products = [
  ['Milano Velvet Sofa', 'living-room', 2499, 'Velvet', 'Steve JNR Signature', 14, true],
  ['Copenhagen Sectional', 'living-room', 3999, 'Linen', 'Nordic Living', 8, true],
  ['Vienna Leather Recliner', 'living-room', 1899, 'Top-Grain Leather', 'Heritage Craft', 21, false],
  ['Tuscan Upholstered Bed', 'bedroom', 2199, 'Velvet', 'Milano Design', 11, true],
  ['Nordic Platform Bed', 'bedroom', 1599, 'Solid Oak', 'Nordic Living', 17, false],
  ['Tuscany Extendable Table', 'dining', 1799, 'Walnut Wood', 'Heritage Craft', 9, true],
  ['Nordic Oak Dining Table', 'dining', 1299, 'Solid Oak', 'Nordic Living', 24, false],
  ['Executive Walnut Desk', 'office', 1899, 'Walnut Wood', 'Steve JNR Signature', 6, true],
  ['Ergonomic Mesh Chair', 'office', 599, 'Linen', 'Modern Luxe', 38, false],
  ['Marble Kitchen Island', 'kitchen', 2499, 'Marble', 'LuxCraft', 5, true],
  ['Rattan Patio Set', 'outdoor', 1399, 'Rattan', 'Artisan House', 18, false],
  ['Royal Velvet Throne', 'luxury-collection', 5999, 'Velvet', 'Steve JNR Signature', 3, true],
  ['Hotel Lobby Sofa Set', 'hotel-furniture', 4999, 'Linen', 'Prestige Line', 7, false],
  ['Brass Floor Lamp', 'lighting', 349, 'Brass', 'Modern Luxe', 42, false],
  ['Tall Bookcase Oak', 'storage', 899, 'Solid Oak', 'Classic Touch', 16, false],
] as const;

async function main() {
  const roles = await Promise.all([
    prisma.role.upsert({ where: { code: RoleCode.CUSTOMER }, update: {}, create: { code: RoleCode.CUSTOMER, name: 'Customer' } }),
    prisma.role.upsert({ where: { code: RoleCode.STAFF }, update: {}, create: { code: RoleCode.STAFF, name: 'Staff' } }),
    prisma.role.upsert({ where: { code: RoleCode.ADMIN }, update: {}, create: { code: RoleCode.ADMIN, name: 'Administrator' } }),
  ]);
  const adminRole = roles.find((role) => role.code === RoleCode.ADMIN)!;
  const seedPassword = process.env.SEED_ADMIN_PASSWORD;
  if (!seedPassword) throw new Error('SEED_ADMIN_PASSWORD must be provided before seeding the administrator');
  const passwordHash = await bcrypt.hash(seedPassword, 12);
  const admin = await prisma.user.upsert({ where: { email: process.env.SEED_ADMIN_EMAIL ?? 'admin@stevejnr.com' }, update: { passwordHash, status: 'ACTIVE' }, create: { name: 'Steve JNR Admin', email: process.env.SEED_ADMIN_EMAIL ?? 'admin@stevejnr.com', passwordHash, roles: { create: { roleId: adminRole.id } }, preference: { create: {} } } });

  const categoryMap = new Map<string, string>();
  for (const [name, slug, description, categoryImage, icon] of categories) { const category = await prisma.category.upsert({ where: { slug }, update: { name, description, image: categoryImage, icon }, create: { name, slug, description, image: categoryImage, icon } }); categoryMap.set(slug, category.id); }
  const brandMap = new Map<string, string>();
  for (const name of [...new Set(products.map((product) => product[4]))]) brandMap.set(name, (await prisma.brand.upsert({ where: { name }, update: {}, create: { name, logo: name[0] } })).id);
  const materialMap = new Map<string, string>();
  for (const name of [...new Set(products.map((product) => product[3]))]) materialMap.set(name, (await prisma.material.upsert({ where: { name }, update: {}, create: { name } })).id);
  const colorNames = ['Black', 'White', 'Gold', 'Beige', 'Gray', 'Navy', 'Brown', 'Cream'];
  const colorMap = new Map<string, string>();
  for (const name of colorNames) colorMap.set(name, (await prisma.color.upsert({ where: { name }, update: {}, create: { name } })).id);

  for (const [name, category, price, material, brand, stockCount, featured] of products) {
    const product = await prisma.product.upsert({ where: { sku: name.toUpperCase().replace(/[^A-Z0-9]+/g, '-').slice(0, 24) }, update: { stockCount, inStock: stockCount > 0, isFeatured: featured }, create: { name, slug: name.toLowerCase().replace(/[^a-z0-9]+/g, '-'), sku: name.toUpperCase().replace(/[^A-Z0-9]+/g, '-').slice(0, 24), description: `${name} combines timeless design, premium materials, and expert craftsmanship for an elevated space.`, price, originalPrice: featured ? price * 1.2 : undefined, discount: featured ? 20 : undefined, brandId: brandMap.get(brand)!, materialId: materialMap.get(material)!, categoryId: categoryMap.get(category)!, stockCount, inStock: stockCount > 0, isFeatured: featured, isNew: featured, isBestSeller: featured, isOnSale: featured, warranty: '5 years', deliveryTime: '2-3 weeks', width: '220 cm', height: '85 cm', depth: '95 cm', weight: '45 kg', images: { create: [{ url: image(276583), position: 0 }, { url: image(1866149), position: 1 }] }, features: { create: [{ value: 'Premium craftsmanship', position: 0 }, { value: 'Built for everyday luxury', position: 1 }] }, colors: { create: [{ colorId: colorMap.get('Beige')! }, { colorId: colorMap.get('Gray')! }] } } });
    if (featured) await prisma.review.upsert({ where: { id: `seed-review-${product.id}` }, update: {}, create: { id: `seed-review-${product.id}`, productId: product.id, userId: admin.id, author: admin.name, avatar: admin.avatar, rating: 5, title: 'Beautiful quality', comment: 'Excellent craftsmanship and a smooth delivery experience.', verified: true, status: 'APPROVED' } });
  }

  await prisma.coupon.upsert({ where: { code: 'WELCOME15' }, update: {}, create: { title: 'New Customer 15% Off', description: 'Save on your first order.', code: 'WELCOME15', discount: 15, type: 'percentage', validUntil: new Date(Date.now() + 90 * 86_400_000), active: true, image: image(276583) } });
  await prisma.coupon.upsert({ where: { code: 'SUMMER40' }, update: {}, create: { title: 'Summer Sale - Up to 40% Off', description: 'Limited-time savings on selected pieces.', code: 'SUMMER40', discount: 40, type: 'percentage', validUntil: new Date(Date.now() + 30 * 86_400_000), active: true, image: image(1866149) } });
  const faqs = [['How long does delivery take?', 'Standard delivery takes 2-3 weeks for in-stock items.', 'Shipping'], ['What is your return policy?', 'We offer a 30-day return policy on non-custom items in original condition.', 'Returns'], ['What payment methods do you accept?', 'We accept M-Pesa, Visa, MasterCard, PayPal, and Cash on Delivery.', 'Payment'], ['Do you offer a warranty?', 'All furniture includes a 5-year warranty against manufacturing defects.', 'Products'], ['How do I track my order?', 'Use your order number in the customer dashboard tracking page.', 'Orders']];
  for (const [position, [question, answer, category]] of faqs.entries()) await prisma.fAQ.upsert({ where: { id: `seed-${category}-${question.slice(0, 8)}` }, update: { question, answer, category, position }, create: { id: `seed-${category}-${question.slice(0, 8)}`, question, answer, category, position } });
  const services = [['Interior Design', 'Palette'], ['Custom Furniture', 'Hammer'], ['Furniture Installation', 'Wrench'], ['Hotel Furnishing', 'Building2'], ['Office Setup', 'Briefcase'], ['Delivery & Logistics', 'Truck']];
  for (const [title, icon] of services) await prisma.service.upsert({ where: { id: `seed-service-${title}` }, update: {}, create: { id: `seed-service-${title}`, title, icon, description: `Professional ${title.toLowerCase()} services for residential, commercial, and hospitality spaces.`, image: image(1866149), features: { create: [{ value: 'Free consultation', position: 0 }, { value: 'Expert support', position: 1 }] } } });
  const posts = [['How to Style a Luxury Living Room in 2026', 'Interior Design'], ['The Ultimate Guide to Choosing the Perfect Sofa', 'Buying Guides'], ['Caring for Your Leather Furniture', 'Maintenance']];
  for (const [title, category] of posts) await prisma.blogPost.upsert({ where: { slug: title.toLowerCase().replace(/[^a-z0-9]+/g, '-') }, update: {}, create: { title, slug: title.toLowerCase().replace(/[^a-z0-9]+/g, '-'), excerpt: `Expert advice from the Steve JNR design team on ${title.toLowerCase()}.`, content: `# ${title}\n\nQuality, proportion, and thoughtful planning are the foundation of a beautiful space.`, authorId: admin.id, authorName: admin.name, authorAvatar: admin.avatar, category, image: image(276583), readTime: 5, published: true } });
  const team = [['Steve JNR', 'Founder & CEO'], ['Grace Wanjiku', 'Creative Director'], ['James Mwangi', 'Head of Operations']];
  for (const [position, [name, role]] of team.entries()) await prisma.teamMember.upsert({ where: { id: `seed-team-${position}` }, update: {}, create: { id: `seed-team-${position}`, name, role, avatar: image(100 + position), bio: `${name} helps create exceptional spaces and experiences for Steve JNR customers.` } });
  const achievements = [['2011', 'Founded', 'Steve JNR Furnitures opens its first workshop in Nairobi.'], ['2017', 'International Expansion', 'Began serving customers across East Africa.'], ['2025', '10,000+ Customers', 'Reached a milestone of satisfied customers.']];
  for (const [position, [year, title, description]] of achievements.entries()) await prisma.achievement.upsert({ where: { id: `seed-achievement-${position}` }, update: {}, create: { id: `seed-achievement-${position}`, year: Number(year), title, description, position } });
  const coreValues = [['Award', 'Quality First'], ['Leaf', 'Sustainability'], ['Heart', 'Customer Love']];
  for (const [position, [icon, title]] of coreValues.entries()) await prisma.coreValue.upsert({ where: { id: `seed-value-${position}` }, update: {}, create: { id: `seed-value-${position}`, icon, title, description: `We bring ${title.toLowerCase()} to every piece and every customer relationship.`, position } });
  const stats: Array<[string, number, string]> = [['Happy Customers', 12500, '+'], ['Products Crafted', 8500, '+'], ['Years of Excellence', 15, ''], ['Design Awards', 28, '']];
  for (const [position, [label, value, suffix]] of stats.entries()) await prisma.siteStat.upsert({ where: { label }, update: { value }, create: { label, value, suffix, position } });
  const storeSettings: Record<string, unknown> = {
    storeName: 'Steve JNR Furnitures',
    contactEmail: 'hello@stevejnr.com',
    contactPhone: '+254 700 123 456',
    contactAddress: 'Westlands, Nairobi, Kenya',
    contactHours: 'Monday-Saturday, 9AM-7PM',
    whatsapp: '254700123456',
    branches: [
      { name: 'Nairobi Flagship', address: 'Westlands, Nairobi', phone: '+254 700 123 456', hours: 'Mon-Sat: 9AM-7PM' },
      { name: 'Mombasa Branch', address: 'Nyali, Mombasa', phone: '+254 700 654 321', hours: 'Mon-Sat: 9AM-6PM' },
      { name: 'Kisumu Branch', address: 'CBD, Kisumu', phone: '+254 700 789 012', hours: 'Mon-Sat: 9AM-6PM' },
    ],
    policies: [
      { id: 'privacy', icon: 'Lock', title: 'Privacy Policy', content: 'We respect your privacy and only collect information necessary to process orders and improve your shopping experience.' },
      { id: 'returns', icon: 'RotateCcw', title: 'Return Policy', content: 'We offer a 30-day return policy on non-custom items in original condition. Custom orders are non-returnable.' },
      { id: 'shipping', icon: 'Truck', title: 'Shipping Policy', content: 'Standard delivery takes 2-3 weeks for in-stock items. Express delivery and international shipping are available on request.' },
      { id: 'warranty', icon: 'Shield', title: 'Warranty Policy', content: 'Furniture includes a 5-year warranty against manufacturing defects. Normal wear and misuse are excluded.' },
      { id: 'terms', icon: 'FileText', title: 'Terms of Service', content: 'Use of our website and services is subject to our published policies, pricing, availability, and service terms.' },
    ],
  };
  for (const [key, value] of Object.entries(storeSettings)) await prisma.storeSetting.upsert({ where: { key }, update: { value: value as any }, create: { key, value: value as any } });
  await prisma.notification.create({ data: { title: 'Welcome to the admin console', message: `Seed data loaded by ${admin.name}.`, type: 'SYSTEM' } });
  console.log(`Seeded ${products.length} products, ${categories.length} categories, and demo accounts.`);
}

main().catch((error) => { console.error(error); process.exitCode = 1; }).finally(() => prisma.$disconnect());
