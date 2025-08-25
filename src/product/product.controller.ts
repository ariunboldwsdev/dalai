import { Body, Controller, Delete, Get, Param, Patch, Post, Query, ParseBoolPipe, ParseIntPipe, DefaultValuePipe, NotFoundException } from '@nestjs/common';
import { IsArray, IsString } from 'class-validator';
import { ListProductsQuery } from './dto/list-product-query';
import { AddImageDto } from './dto/add-image.dto';
import { CreateProductDto } from './dto/create-product.dto';
import { UpdateProductDto } from './dto/update-product.dto';
import { ProductService } from './product.service';

class ReorderImagesDto {
  @IsArray()
  @IsString({ each: true })
  imageIds!: string[]; // desired order
}

@Controller('products')
export class ProductController {
  constructor(private readonly products: ProductService) { }

  // Create product
  @Post()
  create(@Body() body: CreateProductDto) {
    return this.products.create(body);
  }

  // List products with filters & pagination
  @Get()
  findAll(@Query() query: ListProductsQuery) {
    return this.products.findAll(query);
  }

  // Get by id
  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.products.findById(id);
  }

  // Get by sku (use /products/sku/:sku)
  @Get('sku/:sku')
  findBySku(@Param('sku') sku: string) {
    return this.products.findBySku(sku);
  }

  // Update
  @Patch(':id')
  update(@Param('id') id: string, @Body() body: UpdateProductDto) {
    return this.products.update(id, body);
  }

  // Delete
  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.products.remove(id);
  }

  // Mark/unmark todayMark
  @Patch(':id/todayMark')
  setTodayMark(
    @Param('id') id: string,
    @Query('value', new DefaultValuePipe('true')) value: string,
  ) {
    const v = value === 'true' || value === '1';
    return this.products.setTodayMark(id, v);
  }

  // Add image
  @Post(':id/images')
  addImage(@Param('id') productId: string, @Body() body: AddImageDto) {
    return this.products.addImage(productId, body);
  }

  // Update image metadata
  @Patch(':id/images/:imageId')
  updateImage(
    @Param('id') productId: string,
    @Param('imageId') imageId: string,
    @Body() body: Partial<{ path: string; alt: string; sortOrder: number; isPrimary: boolean }>,
  ) {
    // if isPrimary true, enforce via service helper
    if (body && body.isPrimary === true) {
      return this.products.setPrimaryImage(productId, imageId);
    }
    return this.products.updateImage(imageId, body as any);
  }

  // Remove image
  @Delete(':id/images/:imageId')
  removeImage(@Param('imageId') imageId: string) {
    return this.products.removeImage(imageId);
  }

  // Reorder images
  @Post(':id/images/reorder') 
  reorderImages(@Param('id') productId: string, @Body() body: ReorderImagesDto) {
    return this.products.reorderImages(productId, body.imageIds);
  }
}
