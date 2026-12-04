import { AppError } from "../errors/AppError";
import type { Category, Product, ProductVariant } from "../generated/prisma/client";
import { CategoryOperations } from "../repository/CategoryOperations";
import { ProductOperations } from "../repository/ProductOperations";
import { ProductVariantOperations } from "../repository/ProductVariantOperations";
import type { CreateProductInput, CreateVariantInput, ListProductsInput, UpdateProductInput } from "../schemas/product";

export class ProductService {
    static async list({ page, limit, category }: ListProductsInput) {
        const [products, total] = await Promise.all([
            ProductOperations.findManyActive(category, (page - 1) * limit, limit),
            ProductOperations.countActive(category),
        ]);
        return { data: products.map(ProductService.toProduct), page, limit, total };
    }

    static async getById(id: string) {
        const product = await ProductOperations.findActiveById(id);
        if (!product) throw new AppError("NOT_FOUND", "Produto não encontrado");
        return { ...ProductService.toProduct(product), variants: product.variants.map(ProductService.toVariant) };
    }

    static async create(data: CreateProductInput) {
        await ProductService.ensureCategoryExists(data.categoryId);
        const product = await ProductOperations.create(data);
        return { ...ProductService.toProduct(product), active: product.active };
    }

    static async update(id: string, data: UpdateProductInput) {
        if (data.categoryId) await ProductService.ensureCategoryExists(data.categoryId);
        const product = await ProductOperations.update(id, data);
        return { ...ProductService.toProduct(product), active: product.active };
    }

    static async addVariant(productId: string, data: CreateVariantInput) {
        const product = await ProductOperations.findById(productId);
        if (!product) throw new AppError("NOT_FOUND", "Produto não encontrado");
        return ProductService.toVariant(await ProductVariantOperations.create({ ...data, productId }));
    }

    private static async ensureCategoryExists(categoryId: string) {
        const category = await CategoryOperations.findById(categoryId);
        if (!category) throw new AppError("NOT_FOUND", "Categoria não encontrada");
    }

    private static toProduct({ id, name, description, priceCents, category }: Product & { category: Category }) {
        return { id, name, description, priceCents, category };
    }

    private static toVariant({ id, size, color, sku, stock }: ProductVariant) {
        return { id, size, color, sku, stock };
    }
}
