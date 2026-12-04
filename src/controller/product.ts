import { Router } from "express";
import { authenticate } from "../middlewares/authenticate";
import { authorize } from "../middlewares/authorize";
import {
    createProductSchema,
    createVariantSchema,
    idParamSchema,
    listProductsSchema,
    updateProductSchema,
} from "../schemas/product";
import { ProductService } from "../service/ProductService";

export const productController = Router();

productController.get("/", async (req, res) => {
    res.json(await ProductService.list(listProductsSchema.parse(req.query)));
});

productController.get("/:id", async (req, res) => {
    const { id } = idParamSchema.parse(req.params);
    res.json(await ProductService.getById(id));
});

productController.post("/", authenticate, authorize("ADMIN"), async (req, res) => {
    res.status(201).json(await ProductService.create(createProductSchema.parse(req.body)));
});

productController.patch("/:id", authenticate, authorize("ADMIN"), async (req, res) => {
    const { id } = idParamSchema.parse(req.params);
    res.json(await ProductService.update(id, updateProductSchema.parse(req.body)));
});

productController.post("/:id/variants", authenticate, authorize("ADMIN"), async (req, res) => {
    const { id } = idParamSchema.parse(req.params);
    res.status(201).json(await ProductService.addVariant(id, createVariantSchema.parse(req.body)));
});
