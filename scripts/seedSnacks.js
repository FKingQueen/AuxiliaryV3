const admin = require("firebase-admin");
const serviceAccount = require("../firebase-admin-key.json");

// Initialize Firebase Admin
admin.initializeApp({
    credential: admin.credential.cert(serviceAccount),
    projectId: "auxiliaryv2-87fa0",
});

const db = admin.firestore();

// Canteen data
const canteens = [
    {
        id: "CAFSD",
        name: "Cafeteria Building",
        location: "Building A, Ground Floor",
        operatingHours: "6:00 AM - 6:00 PM",
    },
    {
        id: "CCIS",
        name: "CCIS Canteen",
        location: "College of Computer and Information Sciences",
        operatingHours: "7:00 AM - 5:00 PM",
    },
    {
        id: "CHS",
        name: "CHS Canteen",
        location: "College of Health Sciences",
        operatingHours: "6:00 AM - 5:00 PM",
    },
    {
        id: "COE",
        name: "COE Canteen",
        location: "College of Engineering",
        operatingHours: "6:00 AM - 6:00 PM",
    },
    {
        id: "ADMIN",
        name: "Administration Canteen",
        location: "Administrative Building",
        operatingHours: "7:00 AM - 4:00 PM",
    },
];

// Snack data for each canteen
const getSnacksForCanteen = () => [
    {
        name: "Siopao",
        description: "Steamed pork bun with savory filling",
        price: 25,
        category: "meals",
        available: true,
        quantity: 50,
        image: "https://via.placeholder.com/150?text=Siopao",
    },
    {
        name: "Fried Chicken",
        description: "Crispy fried chicken with garlic rice",
        price: 65,
        category: "meals",
        available: true,
        quantity: 40,
        image: "https://via.placeholder.com/150?text=Fried+Chicken",
    },
    {
        name: "Lumpia",
        description: "Crispy spring rolls with sweet sauce",
        price: 20,
        category: "snacks",
        available: true,
        quantity: 60,
        image: "https://via.placeholder.com/150?text=Lumpia",
    },
    {
        name: "Empanada",
        description: "Fried pastry with meat filling",
        price: 15,
        category: "snacks",
        available: true,
        quantity: 55,
        image: "https://via.placeholder.com/150?text=Empanada",
    },
    {
        name: "Iced Tea",
        description: "Refreshing iced tea",
        price: 15,
        category: "drinks",
        available: true,
        quantity: 80,
        image: "https://via.placeholder.com/150?text=Iced+Tea",
    },
    {
        name: "Mango Juice",
        description: "Fresh mango juice",
        price: 20,
        category: "drinks",
        available: true,
        quantity: 70,
        image: "https://via.placeholder.com/150?text=Mango+Juice",
    },
    {
        name: "Carbonara",
        description: "Creamy pasta with bacon and egg",
        price: 55,
        category: "meals",
        available: true,
        quantity: 35,
        image: "https://via.placeholder.com/150?text=Carbonara",
    },
    {
        name: "Sandwich",
        description: "Toasted sandwich with ham and cheese",
        price: 40,
        category: "meals",
        available: true,
        quantity: 45,
        image: "https://via.placeholder.com/150?text=Sandwich",
    },
    {
        name: "Cookies",
        description: "Assorted chocolate chip cookies",
        price: 10,
        category: "snacks",
        available: true,
        quantity: 100,
        image: "https://via.placeholder.com/150?text=Cookies",
    },
    {
        name: "Sprite",
        description: "Lemon-lime flavored soft drink",
        price: 18,
        category: "drinks",
        available: true,
        quantity: 90,
        image: "https://via.placeholder.com/150?text=Sprite",
    },
];

async function seedDatabase() {
    try {
        console.log("🌱 Starting to seed canteen and snack data...\n");

        for (const canteen of canteens) {
            console.log(`📍 Creating canteen: ${canteen.name} (${canteen.id})`);

            // Create canteen document
            const canteenRef = db.collection("canteens").doc(canteen.id);
            await canteenRef.set({
                id: canteen.id,
                name: canteen.name,
                location: canteen.location,
                operatingHours: canteen.operatingHours,
                createdAt: admin.firestore.Timestamp.now(),
            });

            // Get snacks for this canteen
            const snacks = getSnacksForCanteen();

            // Add snacks to subcollection
            let snackCount = 0;
            for (const snack of snacks) {
                const snackRef = canteenRef.collection("snacks").doc();
                await snackRef.set({
                    ...snack,
                    canteenId: canteen.id,
                    createdAt: admin.firestore.Timestamp.now(),
                });
                snackCount++;
            }

            console.log(`   ✅ Added ${snackCount} snacks\n`);
        }

        console.log("🎉 Database seeding completed successfully!");
        process.exit(0);
    } catch (error) {
        console.error("❌ Error seeding database:", error);
        process.exit(1);
    }
}

// Run the seed function
seedDatabase();
