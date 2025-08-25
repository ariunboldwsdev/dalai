import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { Prisma, ProductImage } from '@prisma/client';
// ТӨСЛИЙНХӨӨ ЗАМД ТОХИРУУЛ: tsconfig paths ашиглаагүй бол доорхыг '../prisma/prisma.service' гэж сольж болно
import { PrismaService } from 'prisma/prisma.service';
import { CreateProductImageDto } from './dto/create-product-image.dto';
import { CreateProductDto } from './dto/create-product.dto';
import { UpdateProductDto } from './dto/update-product.dto';
import { ListProductsQuery } from './dto/list-product-query';



@Injectable()
export class ProductService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * price утгыг Prisma.Decimal болгож найдвартай хөрвүүлэх туслах функц
   * - number эсвэл "123.45"/"123,45" хэлбэрийн string-ийг зөвшөөрнө
   * - буруу формат ирвэл BadRequestException шиднэ
   */
  private toDecimal(value: string | number | Prisma.Decimal | undefined | null): Prisma.Decimal | undefined {
    if (value === undefined || value === null) return undefined;
    try {
      if (value instanceof Prisma.Decimal) return value;
      if (typeof value === 'number') return new Prisma.Decimal(value);
      const trimmed = String(value).trim();
      if (!trimmed) return undefined;
      if (!/^[-+]?\d+(?:[.,]\d+)?$/.test(trimmed)) {
        throw new BadRequestException('price талбар нь тоо байх ёстой');
      }
      return new Prisma.Decimal(trimmed.replace(',', '.'));
    } catch (e) {
      if (e instanceof BadRequestException) throw e;
      throw new BadRequestException('price утга буруу байна');
    }
  }

  /**
   * Бараа үүсгэх (зурагтай/зургүй)
   * - sku байх ёстой (хоосон бол алдаа)
   * - images дотор хамгийн ихдээ 1 ширхэгийг isPrimary=true байлгах
   * - price ирээгүй бол 0.00 гэж үзнэ (schema дээр чинь default(0.00) байгаа тул эндээс ч мөн 0 өгнө)
   */
  async create(dto: CreateProductDto) {
    if (!dto.sku?.trim()) throw new BadRequestException('sku шаардлагатай');

    const primaryCount = dto.images?.filter((i) => i.isPrimary)?.length ?? 0;
    if (primaryCount > 1) {
      throw new BadRequestException('Үндсэн (primary) зураг нэгээс олон байж болохгүй');
    }

    const data: Prisma.ProductCreateInput = {
      sku: dto.sku.trim(),
      name: dto.name?.trim(),
      description: dto.description?.trim(),
      color: dto.color ?? undefined,
      price: this.toDecimal(dto.price) ?? new Prisma.Decimal(0),
      todayMark: dto.todayMark ?? false,
      images: dto.images && dto.images.length
        ? {
            create: dto.images.map((img, index) => ({
              path: img.path,
              alt: img.alt,
              sortOrder: img.sortOrder ?? index,
              isPrimary: img.isPrimary ?? false,
            })),
          }
        : undefined,
    };

    try {
      return await this.prisma.product.create({
        data,
        // Зураг буцаах дараалал: эхлээд primary, дараа нь sortOrder, эцэст нь id
        include: { images: { orderBy: [{ isPrimary: 'desc' }, { sortOrder: 'asc' }, { id: 'asc' }] } },
      });
    } catch (e: any) {
      // P2002: unique constraint зөрчсөн (ихэнхдээ sku давхцсан үед)
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') {
        throw new BadRequestException('DUPLICATE: Давхардсан утга байна (жишээ нь sku).');
      }
      throw e;
    }
  }

  /**
   * Бараануудыг жагсаах + хайлт/шүүлт + pagination + эрэмбэлэлт
   */
  async findAll(params: ListProductsQuery = {}) {
    const { q, todayMark, minPrice, maxPrice, skip = 0, take = 20, sort = 'new' } = params;

    // take/skip-ийг хамгаалалттай болгоё (cap: 100)
    const safeSkip = Math.max(skip ?? 0, 0);
    const safeTake = Math.min(Math.max(take ?? 20, 1), 100);

    const where: Prisma.ProductWhereInput = {
      AND: [
        q
          ? {
              OR: [
                { sku: { contains: q, mode: 'insensitive' } },
                { name: { contains: q, mode: 'insensitive' } },
                { description: { contains: q, mode: 'insensitive' } },
              ],
            }
          : {},
        todayMark !== undefined ? { todayMark } : {},
        minPrice !== undefined ? { price: { gte: new Prisma.Decimal(minPrice) } } : {},
        maxPrice !== undefined ? { price: { lte: new Prisma.Decimal(maxPrice) } } : {},
      ],
    };

    const orderBy: Prisma.ProductOrderByWithRelationInput[] = (() => {
      switch (sort) {
        case 'priceAsc':
          return [{ price: 'asc' }];
        case 'priceDesc':
          return [{ price: 'desc' }];
        case 'updated':
          return [{ updatedAt: 'desc' }];
        case 'new':
        default:
          return [{ createdAt: 'desc' }];
      }
    })();

    const [items, total] = await this.prisma.$transaction([
      this.prisma.product.findMany({
        where,
        orderBy,
        skip: safeSkip,
        take: safeTake,
        include: { images: { orderBy: [{ isPrimary: 'desc' }, { sortOrder: 'asc' }, { id: 'asc' }] } },
      }),
      this.prisma.product.count({ where }),
    ]);

    return { items, total, skip: safeSkip, take: safeTake };
  }

  /** ID-гаар авах */
  async findById(id: string) {
    const product = await this.prisma.product.findUnique({
      where: { id },
      include: { images: { orderBy: [{ isPrimary: 'desc' }, { sortOrder: 'asc' }, { id: 'asc' }] } },
    });
    if (!product) throw new NotFoundException('Бараа олдсонгүй');
    return product;
  }

  /** SKU-гаар авах */
  async findBySku(sku: string) {
    const product = await this.prisma.product.findUnique({
      where: { sku },
      include: { images: { orderBy: [{ isPrimary: 'desc' }, { sortOrder: 'asc' }, { id: 'asc' }] } },
    });
    if (!product) throw new NotFoundException('Бараа олдсонгүй');
    return product;
  }

  /**
   * Үндсэн талбаруудыг шинэчлэх (partial update / PATCH)
   * - price ирсэн тохиолдолд л хөрвүүлж тавина, ирээгүй бол өөрчлөхгүй
   * - updatedAt-ыг Prisma өөрөө @updatedAt-тай тул автоматаар шинэчилнэ
   */
  async update(id: string, dto: UpdateProductDto) {
    const price = Object.prototype.hasOwnProperty.call(dto, 'price')
      ? this.toDecimal(dto.price as any)
      : undefined;

    const data: Prisma.ProductUpdateInput = {
      name: dto.name?.trim(),
      description: dto.description?.trim(),
      color: dto.color ?? undefined,
      todayMark: dto.todayMark,
      price, // undefined байвал өөрчлөхгүй
    };

    try {
      return await this.prisma.product.update({
        where: { id },
        data,
        include: { images: { orderBy: [{ isPrimary: 'desc' }, { sortOrder: 'asc' }, { id: 'asc' }] } },
      });
    } catch (e: any) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2025') {
        throw new NotFoundException('Бараа олдсонгүй');
      }
      throw e;
    }
  }

  /** Бараа устгах (зурагнууд Cascade болно) */
  async remove(id: string) {
    try {
      await this.prisma.product.delete({ where: { id } });
      return { ok: true };
    } catch (e: any) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2025') {
        throw new NotFoundException('Бараа олдсонгүй');
      }
      throw e;
    }
  }

  /** todayMark-ийг тохируулах */
  async setTodayMark(id: string, value: boolean) {
    return this.prisma.product.update({ where: { id }, data: { todayMark: value } });
  }

  /**
   * Сонгосон зураг л primary=true байхыг баталгаажуулах (апп түвшний enforce)
   */
  async setPrimaryImage(productId: string, imageId: string) {
    // Зураг үнэхээр энэ бараанд хамаарах эсэхийг шалгах
    const img = await this.prisma.productImage.findUnique({ where: { id: imageId } });
    if (!img || img.productId !== productId) {
      throw new NotFoundException('Энэ бараанд харьяалагдах зураг олдсонгүй');
    }

    await this.prisma.$transaction([
      // тухайн барааны бүх зурагны primary-г цэвэрлэнэ
      this.prisma.productImage.updateMany({ where: { productId }, data: { isPrimary: false } }),
      // сонгосон зурагийг primary болгоно
      this.prisma.productImage.update({ where: { id: imageId }, data: { isPrimary: true } }),
    ]);

    return this.findById(productId);
  }

  /** Зураг нэмэх */
  async addImage(productId: string, dto: CreateProductImageDto) {
    try {
      return await this.prisma.productImage.create({
        data: {
          productId,
          path: dto.path,
          alt: dto.alt,
          sortOrder: dto.sortOrder ?? 0,
          isPrimary: dto.isPrimary ?? false,
        },
      });
    } catch (e: any) {
      // Хэрэв schema-д @@unique([productId, path]) байгаа бол давхардал дээр P2002 орж ирнэ
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') {
        throw new BadRequestException('Энэ бараанд ийм path-тай зураг аль хэдийн бий');
      }
      throw e;
    }
  }

  /** Зургийн мета мэдээлэл шинэчлэх */
  async updateImage(
    imageId: string,
    data: Partial<Pick<ProductImage, 'path' | 'alt' | 'sortOrder' | 'isPrimary'>>,
  ) {
    try {
      return await this.prisma.productImage.update({ where: { id: imageId }, data });
    } catch (e: any) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2025') {
        throw new NotFoundException('Зураг олдсонгүй');
      }
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') {
        throw new BadRequestException('Энэ бараанд ийм path-тай зураг давхцаж байна');
      }
      throw e;
    }
  }

  /** Зураг устгах */
  async removeImage(imageId: string) {
    try {
      await this.prisma.productImage.delete({ where: { id: imageId } });
      return { ok: true };
    } catch (e: any) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2025') {
        throw new NotFoundException('Зураг олдсонгүй');
      }
      throw e;
    }
  }

  /**
   * Олон зургийг дахин эрэмбэлэх (sortOrder-ыг массивын индекстэй тэнцүүлнэ)
   * - Зайлшгүй шалгах: ирсэн imageId бүр тухайн productId-д харьяалагдаж байгаа эсэх
   */
  async reorderImages(productId: string, orderedImageIds: string[]) {
    const imgs = await this.prisma.productImage.findMany({
      where: { productId, id: { in: orderedImageIds } },
      select: { id: true },
    });
    if (imgs.length !== orderedImageIds.length) {
      throw new BadRequestException('Зарим зураг энэ бараанд хамаарахгүй байна');
    }

    await this.prisma.$transaction(
      orderedImageIds.map((id, idx) =>
        this.prisma.productImage.update({ where: { id }, data: { sortOrder: idx } }),
      ),
    );
    return this.findById(productId);
  }
}
