import { API_URL } from "@/constants/api";
import { db, updateDoc, doc, subscribeToOrder } from "@/services/firestoreService";

/**
 * Create a payment checkout session via PayMongo
 * @param {string} orderId - Firestore order document ID
 * @param {number} totalPrice - Total amount in PHP
 * @param {string} description - Payment description
 * @returns {Promise<{orderId, checkoutUrl, expiresAt, totalPrice, sessionId}>}
 */
export const createQRPayment = async (orderId, totalPrice, description) => {
    console.log("💳 Creating PayMongo checkout for order:", orderId, "API:", API_URL);

    let response;
    try {
        response = await fetch(`${API_URL}/api/payments/create-qr`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ orderId, totalPrice, description }),
        });
    } catch (networkError) {
        throw new Error(`Cannot reach payment server at ${API_URL}. Make sure the cashier app is running.`);
    }

    // Check if response is JSON (not an HTML error page)
    const contentType = response.headers.get("content-type") || "";
    if (!contentType.includes("application/json")) {
        const text = await response.text();
        console.error("❌ Non-JSON response from server:", text.slice(0, 200));
        throw new Error(`Payment server returned an error (${response.status}). Make sure the cashier app is running at ${API_URL}.`);
    }

    const result = await response.json();

    if (!result.success) {
        throw new Error(result.error || "Failed to create payment session");
    }

    // Store checkout session data in Firestore order
    await updateDoc(doc(db, "orders", orderId), {
        paymongoSessionId: result.sessionId,
        checkoutUrl: result.checkoutUrl,
        qrExpiresAt: result.expiresAt,
        paymentStatus: "Pending Payment",
    });

    return {
        orderId,
        checkoutUrl: result.checkoutUrl,
        expiresAt: result.expiresAt,
        totalPrice,
        sessionId: result.sessionId,
    };
};

export { subscribeToOrder };
