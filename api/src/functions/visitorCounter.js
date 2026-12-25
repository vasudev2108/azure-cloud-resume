const { app } = require("@azure/functions");
const { CosmosClient } = require("@azure/cosmos");

const endpoint = process.env.COSMOS_ENDPOINT;
const key = process.env.COSMOS_KEY;

const databaseId = "ResumeDB";
const containerId = "Counter";
const visitorId = "visitors";

let container;

function getContainer() {
    if (!endpoint || !key) {
        throw new Error("Cosmos DB application settings are missing.");
    }

    if (!container) {
        const client = new CosmosClient({ endpoint, key });
        container = client
            .database(databaseId)
            .container(containerId);
    }

    return container;
}

app.http("visitorCounter", {
    methods: ["GET"],
    authLevel: "anonymous",
    handler: async (request, context) => {
        try {
            const counterContainer = getContainer();

            try {
                // 1. Try atomic increment first (fastest)
                const { resource } = await counterContainer
                    .item(visitorId, visitorId)
                    .patch([
                        {
                            op: "incr",
                            path: "/count",
                            value: 1
                        }
                    ]);

                context.log("Visitor count updated via patch:", resource.count);

                return {
                    status: 200,
                    jsonBody: {
                        count: resource.count
                    }
                };
            } catch (patchError) {
                context.warn("Patch failed, falling back to read/upsert. Reason:", patchError.message);

                // 2. Fallback: Read existing document or create a new one
                let currentCount = 0;
                try {
                    const { resource } = await counterContainer
                        .item(visitorId, visitorId)
                        .read();
                    if (resource && typeof resource.count === "number") {
                        currentCount = resource.count;
                    }
                } catch (readError) {
                    // If 404, document doesn't exist; we'll create it via upsert
                    if (readError.code !== 404) {
                        throw readError;
                    }
                }

                const newCount = currentCount + 1;

                // 3. Upsert the updated document
                const { resource: updatedResource } = await counterContainer.items.upsert({
                    id: visitorId,
                    count: newCount
                });

                context.log("Visitor count updated via upsert:", updatedResource.count);

                return {
                    status: 200,
                    jsonBody: {
                        count: updatedResource.count
                    }
                };
            }
        } catch (error) {
            context.error("Visitor counter error:", error);

            return {
                status: 500,
                jsonBody: {
                    error: "Unable to update visitor count.",
                    detail: error.message,   // <-- Exposes exact reason
                    code: error.code         // <-- Exposes error code (e.g., 404, 401)
                }
            };
        }
    }
});