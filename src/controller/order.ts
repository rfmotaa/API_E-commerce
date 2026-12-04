import { Router } from "express";
import { authenticate } from "../middlewares/authenticate";
import { createOrderSchema, listOrdersSchema } from "../schemas/order";
import { idParamSchema } from "../schemas/product";
import { OrderService } from "../service/OrderService";
import { PaymentService } from "../service/PaymentService";

export const orderController = Router();

orderController.post("/", authenticate, async (req, res) => {
    const data = createOrderSchema.parse(req.body);
    res.status(201).json(await OrderService.create(req.auth!.userId, data));
});

orderController.get("/", authenticate, async (req, res) => {
    const query = listOrdersSchema.parse(req.query);
    res.json(await OrderService.list(req.auth!.userId, query));
});

orderController.get("/:id", authenticate, async (req, res) => {
    const { id } = idParamSchema.parse(req.params);
    res.json(await OrderService.getById(req.auth!.userId, id));
});

orderController.post("/:id/cancel", authenticate, async (req, res) => {
    const { id } = idParamSchema.parse(req.params);
    res.json(await OrderService.cancel(req.auth!.userId, id));
});

orderController.post("/:id/payments", authenticate, async (req, res) => {
    const { id } = idParamSchema.parse(req.params);
    res.status(201).json(await PaymentService.create(req.auth!.userId, id));
});
