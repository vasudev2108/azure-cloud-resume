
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

            // Atomically increment the existing visitor count.
            const { resource } = await counterContainer
                .item(visitorId, visitorId)
                .patch([
                    {
                        op: "incr",
                        path: "/count",
                        value: 1
                    }
                ]);

            context.log("Visitor count updated:", resource.count);

            return {
                status: 200,
                jsonBody: {
                    count: resource.count
                }
            };
        } catch (error) {
            context.error("Visitor counter error:", error);

            return {
                status: 500,
                jsonBody: {
                    error: "Unable to update visitor count."
                }
            };
        }
    }
});
