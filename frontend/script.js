
const visitorCountElement = document.getElementById("visitor-count");

async function updateVisitorCount() {
    try {
        const response = await fetch(
            "https://func-cloud-resume-api-aqd4czcregbkafae.centralindia-01.azurewebsites.net/api/visitorCounter"
        );

        if (!response.ok) {
            throw new Error("Visitor API returned an error");
        }

        const data = await response.json();

        visitorCountElement.textContent = data.count;
    } catch (error) {
        console.error("Visitor counter error:", error);
        visitorCountElement.textContent = "Unavailable";
    }
}

if (visitorCountElement) {
    updateVisitorCount();
}
