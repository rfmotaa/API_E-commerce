// Especificação OpenAPI servida em /docs. Ao mudar uma rota, atualize aqui (há um teste que confere).
type Schema = Record<string, unknown>;

const ref = (name: string) => ({ $ref: `#/components/schemas/${name}` });
const uuid = { type: "string", format: "uuid" };
const dateTime = { type: "string", format: "date-time" };
const str = (extra: Schema = {}) => ({ type: "string", ...extra });
const int = (extra: Schema = {}) => ({ type: "integer", ...extra });
const cents = int({ description: "Valor em centavos", example: 5990 });
const arrayOf = (items: Schema) => ({ type: "array", items });
const object = (properties: Schema, optional: string[] = []) => {
    const required = Object.keys(properties).filter((key) => !optional.includes(key));
    return { type: "object", properties, ...(required.length && { required }) };
};
const page = (item: string) => object({ data: arrayOf(ref(item)), page: int(), limit: int(), total: int() });

const ID = "3f6c2b1a-8d4e-4c7a-9b2f-1e5d6a7c8b90";
const NOW = "2026-12-04T12:00:00.000Z";

const category = { id: ID, name: "Camisetas", slug: "camisetas" };
const product = { id: ID, name: "Camiseta Básica", description: "Camiseta 100% algodão", priceCents: 5990, category };
const variant = { id: ID, size: "M", color: "Preto", sku: "CAM-BAS-PRE-M", stock: 30 };
const user = { id: ID, name: "Ana Teste", email: "ana@loja.test", role: "CUSTOMER" };
const cart = {
    items: [
        {
            id: ID,
            variantId: ID,
            productName: "Camiseta Básica",
            size: "M",
            color: "Preto",
            quantity: 2,
            unitPriceCents: 5990,
            subtotalCents: 11980,
            available: true,
        },
    ],
    totalCents: 11980,
};
const address = {
    zipCode: "01001000",
    street: "Praça da Sé",
    number: "100",
    complement: "apto 1",
    district: "Sé",
    city: "São Paulo",
    state: "SP",
};
const orderSummary = { id: ID, status: "PENDING_PAYMENT", totalCents: 11980, createdAt: NOW };
const order = {
    ...orderSummary,
    items: [{ variantId: ID, productName: "Camiseta Básica", size: "M", color: "Preto", quantity: 2, unitPriceCents: 5990 }],
    shippingAddress: address,
};
const payment = {
    id: ID,
    orderId: ID,
    status: "PENDING",
    amountCents: 11980,
    checkoutUrl: "https://checkout.stripe.com/c/pay/cs_test_exemplo",
    expiresAt: "2026-12-04T12:31:00.000Z",
    createdAt: NOW,
};
const paged = (item: unknown) => ({ data: [item], page: 1, limit: 20, total: 1 });

const ERRORS = {
    400: ["VALIDATION_ERROR", "Dados inválidos (ou JSON malformado, com code BAD_REQUEST)"],
    401: ["UNAUTHORIZED", "Sem token, token inválido, sessão encerrada ou credenciais incorretas"],
    403: ["FORBIDDEN", "Rota exclusiva de administrador"],
    404: ["NOT_FOUND", "Recurso inexistente ou de outro usuário"],
    409: ["CONFLICT", "Registro duplicado ou regra de negócio violada"],
    413: ["BAD_REQUEST", "Corpo da requisição grande demais"],
    429: ["TOO_MANY_REQUESTS", "Mais de 5 tentativas de login em 15 minutos"],
    500: ["INTERNAL_ERROR", "Erro inesperado"],
    502: ["GATEWAY_ERROR", "Falha na comunicação com a Stripe"],
    503: ["SERVICE_UNAVAILABLE", "Redis indisponível ou integração não configurada"],
} as const;

type Operation = {
    tag: string;
    summary: string;
    description?: string;
    auth?: boolean;
    parameters?: Schema[];
    body?: { schema: Schema; example: unknown };
    success: { status: number; description: string; schema?: Schema; example?: unknown };
    errors?: (keyof typeof ERRORS)[];
};

const json = (schema: Schema, example: unknown) => ({ "application/json": { schema, example } });

function operation({ tag, summary, description, auth, parameters, body, success, errors = [] }: Operation) {
    const codes = new Set<keyof typeof ERRORS>([...errors, 500]);
    if (auth) codes.add(401).add(503);
    if (body) codes.add(400).add(413);

    const responses: Record<string, unknown> = {
        [success.status]: {
            description: success.description,
            ...(success.schema && { content: json(success.schema, success.example) }),
        },
    };
    for (const status of codes) {
        const [code, text] = ERRORS[status];
        const details = status === 400 ? { details: [{ field: "campo", message: "motivo" }] } : {};
        responses[status] = {
            description: text,
            content: json(ref("Error"), { error: { code, message: text, ...details } }),
        };
    }

    return {
        tags: [tag],
        summary,
        description,
        parameters,
        security: auth ? [{ bearerAuth: [] }] : [],
        requestBody: body && { required: true, content: json(body.schema, body.example) },
        responses,
    };
}

const idParam = { name: "id", in: "path", required: true, schema: uuid };
const query = (name: string, schema: Schema, description?: string) => ({ name, in: "query", schema, description });
const pagination = [
    query("page", int({ minimum: 1, default: 1 })),
    query("limit", int({ minimum: 1, maximum: 100, default: 20 })),
];

const orderStatus = str({ enum: ["PENDING_PAYMENT", "PAID", "CANCELLED"] });
const paymentStatus = str({ enum: ["PENDING", "APPROVED", "EXPIRED", "CANCELLED", "FAILED"] });
const quantity = int({ minimum: 1, maximum: 99 });
const email = str({ format: "email", maxLength: 254 });

const productProperties = { id: uuid, name: str(), description: str(), priceCents: cents, category: ref("Category") };
const productInput = {
    categoryId: uuid,
    name: str({ minLength: 2, maxLength: 120 }),
    description: str({ maxLength: 2000 }),
    priceCents: int({ minimum: 1, maximum: 100_000_000 }),
};
const variantInput = {
    size: str({ minLength: 1, maxLength: 10 }),
    color: str({ minLength: 1, maxLength: 30 }),
    sku: str({ minLength: 1, maxLength: 40 }),
    stock: int({ minimum: 0, maximum: 1_000_000 }),
};
const orderSummaryProperties = { id: uuid, status: orderStatus, totalCents: cents, createdAt: dateTime };

const schemas = {
    Error: object({
        error: object(
            { code: str(), message: str(), details: arrayOf(object({ field: str(), message: str() })) },
            ["details"],
        ),
    }),
    RegisterInput: object({
        name: str({ minLength: 2, maxLength: 120 }),
        email,
        password: str({ minLength: 8, maxLength: 72, description: "Até 72 bytes" }),
        cpf: str({ pattern: "^\\d{11}$" }),
        phone: str({ pattern: "^\\d{10,11}$" }),
    }),
    LoginInput: object({ email, password: str({ minLength: 1, maxLength: 72 }) }),
    Token: object({ token: str() }),
    User: object({ id: uuid, name: str(), email, role: str({ enum: ["CUSTOMER", "ADMIN"] }) }),
    Category: object({ id: uuid, name: str(), slug: str() }),
    Product: object(productProperties),
    ProductList: page("Product"),
    Variant: object({ id: uuid, ...variantInput }),
    ProductDetail: object({ ...productProperties, variants: arrayOf(ref("Variant")) }),
    AdminProduct: object({ ...productProperties, active: { type: "boolean" } }),
    CreateProductInput: object(productInput, ["description"]),
    UpdateProductInput: {
        type: "object",
        minProperties: 1,
        properties: { ...productInput, active: { type: "boolean" } },
    },
    CreateVariantInput: object(variantInput),
    AddCartItemInput: object({ variantId: uuid, quantity }),
    UpdateCartItemInput: object({ quantity }),
    Cart: object({
        items: arrayOf(
            object({
                id: uuid,
                variantId: uuid,
                productName: str(),
                size: str(),
                color: str(),
                quantity,
                unitPriceCents: cents,
                subtotalCents: cents,
                available: { type: "boolean", description: "false: não entra no total" },
            }),
        ),
        totalCents: cents,
    }),
    ShippingAddress: object(
        {
            zipCode: str({ pattern: "^\\d{8}$" }),
            street: str({ maxLength: 150 }),
            number: str({ maxLength: 20 }),
            complement: str({ maxLength: 80, nullable: true }),
            district: str({ maxLength: 80 }),
            city: str({ maxLength: 80 }),
            state: str({ pattern: "^[A-Za-z]{2}$" }),
        },
        ["complement"],
    ),
    CreateOrderInput: object({ shippingAddress: ref("ShippingAddress") }),
    OrderSummary: object(orderSummaryProperties),
    OrderList: page("OrderSummary"),
    Order: object({
        ...orderSummaryProperties,
        items: arrayOf(
            object({
                variantId: uuid,
                productName: str(),
                size: str(),
                color: str(),
                quantity,
                unitPriceCents: cents,
            }),
        ),
        shippingAddress: ref("ShippingAddress"),
    }),
    Payment: object({
        id: uuid,
        orderId: uuid,
        status: paymentStatus,
        amountCents: cents,
        checkoutUrl: str({ nullable: true, description: "Presente apenas em pagamentos PENDING" }),
        expiresAt: dateTime,
        createdAt: dateTime,
    }),
    PaymentList: page("Payment"),
    Message: object({ message: str() }),
    WebhookAck: object({ received: { type: "boolean" } }),
};

const ok = (schema: string, example: unknown, description = "Sucesso", status = 200) => ({
    status,
    description,
    schema: ref(schema),
    example,
});
const created = (schema: string, example: unknown) => ok(schema, example, "Criado", 201);
const noContent = { status: 204, description: "Sem conteúdo" };
const body = (schema: string, example: unknown) => ({ schema: ref(schema), example });

const paths = {
    "/auth/register": {
        post: operation({
            tag: "Autenticação",
            summary: "Cadastra um cliente",
            body: body("RegisterInput", {
                name: "Ana Teste",
                email: "ana@loja.test",
                password: "Senha@123",
                cpf: "39053344705",
                phone: "11988887777",
            }),
            success: created("User", user),
            errors: [409],
        }),
    },
    "/auth/login": {
        post: operation({
            tag: "Autenticação",
            summary: "Abre uma sessão e devolve o JWT",
            description:
                "Usuários de teste: cliente@loja.test / Cliente@123 e admin@loja.test / Admin@123. " +
                "Copie o token e informe no botão Authorize.",
            body: body("LoginInput", { email: "cliente@loja.test", password: "Cliente@123" }),
            success: ok("Token", { token: "eyJhbGciOiJIUzI1NiIs..." }),
            errors: [401, 429, 503],
        }),
    },
    "/auth/logout": {
        post: operation({ tag: "Autenticação", summary: "Encerra a sessão", auth: true, success: noContent }),
    },
    "/auth/me": {
        get: operation({
            tag: "Autenticação",
            summary: "Dados do usuário autenticado",
            auth: true,
            success: ok("User", user),
            errors: [404],
        }),
    },
    "/products": {
        get: operation({
            tag: "Produtos",
            summary: "Lista os produtos ativos",
            parameters: [...pagination, query("category", str({ maxLength: 60 }), "Slug, ex.: camisetas")],
            success: ok("ProductList", paged(product)),
            errors: [400],
        }),
        post: operation({
            tag: "Produtos",
            summary: "Cria um produto (admin)",
            auth: true,
            body: body("CreateProductInput", { categoryId: ID, name: "Regata", description: "Algodão", priceCents: 4990 }),
            success: created("AdminProduct", { ...product, active: true }),
            errors: [403, 404],
        }),
    },
    "/products/{id}": {
        get: operation({
            tag: "Produtos",
            summary: "Detalha um produto e suas variações",
            parameters: [idParam],
            success: ok("ProductDetail", { ...product, variants: [variant] }),
            errors: [400, 404],
        }),
        patch: operation({
            tag: "Produtos",
            summary: "Altera ou desativa um produto (admin)",
            auth: true,
            parameters: [idParam],
            body: body("UpdateProductInput", { priceCents: 6490, active: true }),
            success: ok("AdminProduct", { ...product, priceCents: 6490, active: true }),
            errors: [403, 404],
        }),
    },
    "/products/{id}/variants": {
        post: operation({
            tag: "Produtos",
            summary: "Adiciona uma variação (admin)",
            auth: true,
            parameters: [idParam],
            body: body("CreateVariantInput", { size: "G", color: "Azul", sku: "REG-AZU-G", stock: 10 }),
            success: created("Variant", { id: ID, size: "G", color: "Azul", sku: "REG-AZU-G", stock: 10 }),
            errors: [403, 404, 409],
        }),
    },
    "/cart": {
        get: operation({ tag: "Carrinho", summary: "Consulta o carrinho", auth: true, success: ok("Cart", cart) }),
    },
    "/cart/items": {
        post: operation({
            tag: "Carrinho",
            summary: "Adiciona um item (soma se já existir)",
            description: "O variantId vem de GET /products/{id}.",
            auth: true,
            body: body("AddCartItemInput", { variantId: ID, quantity: 2 }),
            success: ok("Cart", cart),
            errors: [404, 409],
        }),
    },
    "/cart/items/{id}": {
        patch: operation({
            tag: "Carrinho",
            summary: "Substitui a quantidade de um item",
            auth: true,
            parameters: [idParam],
            body: body("UpdateCartItemInput", { quantity: 2 }),
            success: ok("Cart", cart),
            errors: [404, 409],
        }),
        delete: operation({
            tag: "Carrinho",
            summary: "Remove um item",
            auth: true,
            parameters: [idParam],
            success: noContent,
            errors: [400, 404],
        }),
    },
    "/orders": {
        post: operation({
            tag: "Pedidos",
            summary: "Fecha o pedido a partir do carrinho",
            description: "Baixa o estoque e esvazia o carrinho em uma única transação.",
            auth: true,
            body: body("CreateOrderInput", { shippingAddress: address }),
            success: created("Order", order),
            errors: [409],
        }),
        get: operation({
            tag: "Pedidos",
            summary: "Lista os pedidos do usuário",
            auth: true,
            parameters: [...pagination, query("status", orderStatus)],
            success: ok("OrderList", paged(orderSummary)),
            errors: [400],
        }),
    },
    "/orders/{id}": {
        get: operation({
            tag: "Pedidos",
            summary: "Detalha um pedido",
            auth: true,
            parameters: [idParam],
            success: ok("Order", order),
            errors: [400, 404],
        }),
    },
    "/orders/{id}/cancel": {
        post: operation({
            tag: "Pedidos",
            summary: "Cancela um pedido pendente",
            description: "Devolve o estoque e cancela o pagamento em aberto.",
            auth: true,
            parameters: [idParam],
            success: ok("Order", { ...order, status: "CANCELLED" }),
            errors: [400, 404, 409],
        }),
    },
    "/orders/{id}/payments": {
        post: operation({
            tag: "Pagamentos",
            summary: "Cria o pagamento do pedido (Stripe Checkout)",
            description:
                "Abra a checkoutUrl devolvida e pague com o cartão de teste 4242 4242 4242 4242, " +
                "validade futura e CVC qualquer. A confirmação chega pelo webhook.",
            auth: true,
            parameters: [idParam],
            success: created("Payment", payment),
            errors: [400, 404, 409, 502],
        }),
    },
    "/payments": {
        get: operation({
            tag: "Pagamentos",
            summary: "Histórico de pagamentos do usuário",
            auth: true,
            parameters: [...pagination, query("status", paymentStatus)],
            success: ok("PaymentList", paged(payment)),
            errors: [400],
        }),
    },
    "/payments/{id}": {
        get: operation({
            tag: "Pagamentos",
            summary: "Consulta um pagamento",
            auth: true,
            parameters: [idParam],
            success: ok("Payment", payment),
            errors: [400, 404],
        }),
    },
    "/webhooks/stripe": {
        post: operation({
            tag: "Webhook e retorno",
            summary: "Eventos enviados pela Stripe",
            description:
                "Exige a assinatura da Stripe sobre o corpo bruto, por isso não dá para testar pelo Swagger. " +
                "Use `stripe listen --forward-to localhost:PORTA/webhooks/stripe`. Processamento idempotente. " +
                "Eventos: checkout.session.completed, async_payment_succeeded, async_payment_failed e expired.",
            parameters: [{ name: "Stripe-Signature", in: "header", required: true, schema: str() }],
            body: {
                schema: { type: "object" },
                example: { id: "evt_exemplo", type: "checkout.session.completed", data: { object: {} } },
            },
            success: ok("WebhookAck", { received: true }),
            errors: [503],
        }),
    },
    "/checkout/success": {
        get: operation({
            tag: "Webhook e retorno",
            summary: "Retorno do checkout após o envio do pagamento",
            success: ok("Message", { message: "Pagamento enviado. Consulte o status em GET /payments." }),
        }),
    },
    "/checkout/cancel": {
        get: operation({
            tag: "Webhook e retorno",
            summary: "Retorno do checkout quando o cliente desiste",
            success: ok("Message", { message: "Pagamento não concluído. O pedido continua pendente." }),
        }),
    },
};

export const openapi = {
    openapi: "3.0.3",
    info: {
        title: "API Loja de Roupas",
        version: "1.0.0",
        description:
            "Loja de roupas com pagamentos pela Stripe em modo de teste. Valores em centavos. " +
            "Rotas com cadeado exigem o token do login (botão Authorize).",
    },
    servers: [{ url: "/" }],
    paths,
    components: {
        securitySchemes: { bearerAuth: { type: "http", scheme: "bearer", bearerFormat: "JWT" } },
        schemas,
    },
};
