import { Router } from "express";
import { authenticate } from "../middlewares/authenticate";
import { addCartItemSchema, updateCartItemSchema } from "../schemas/cart";
import { idParamSchema } from "../schemas/product";
import { CartService } from "../service/CartService";

export const cartController = Router();

cartController.get("/", authenticate, async (req, res) => {
    res.json(await CartService.get(req.auth!.userId));
});

cartController.post("/items", authenticate, async (req, res) => {
    const data = addCartItemSchema.parse(req.body);
    res.json(await CartService.addItem(req.auth!.userId, data));
});

cartController.patch("/items/:id", authenticate, async (req, res) => {
    const { id } = idParamSchema.parse(req.params);
    const data = updateCartItemSchema.parse(req.body);
    res.json(await CartService.updateItem(req.auth!.userId, id, data));
});

cartController.delete("/items/:id", authenticate, async (req, res) => {
    const { id } = idParamSchema.parse(req.params);
    await CartService.removeItem(req.auth!.userId, id);
    res.status(204).end();
});
