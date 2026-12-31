const baseUrl = import.meta.env.VITE_API_URL || "http://localhost:5000/api";

export async function api(path, body, method = body ? "POST" : "GET") {
    let response;
    try {
        response = await fetch(baseUrl + path, {
            method,
            credentials: "include",
            headers: body ? { "Content-Type": "application/json" } : {},
            body: JSON.stringify(body)
        });
    } catch {
        throw new Error("Cannot reach Sweety. Check your connection and try again.");
    }

    const data = await response.json().catch(() => null);
    if (!response.ok || !data) {
        const error = new Error(data?.message || "Something went wrong. Please try again.");
        error.status = response.status;
        throw error;
    }
    return data;
}
