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

// Philippine chips, biscuits, and snacks with real barcodes and images
const getSnacksForCanteen = () => [
    {
        name: "Piattos Cheese",
        description: "Crispy potato chips with rich cheese flavor",
        price: 18,
        category: "snacks",
        available: true,
        quantity: 60,
        barcode: "4800016155109",
        image: "https://www.oishi.com.ph/wp-content/uploads/2021/11/Piattos-Cheese-40g.png",
    },
    {
        name: "Piattos Roadhouse BBQ",
        description: "Crispy potato chips with smoky BBQ flavor",
        price: 18,
        category: "snacks",
        available: true,
        quantity: 55,
        barcode: "4800016155208",
        image: "https://www.oishi.com.ph/wp-content/uploads/2021/11/Piattos-Roadhouse-BBQ-40g.png",
    },
    {
        name: "Chippy BBQ",
        description: "Corn chips with tangy BBQ seasoning",
        price: 12,
        category: "snacks",
        available: true,
        quantity: 80,
        barcode: "4800016121104",
        image: "https://jacknsuperstore.com/cdn/shop/products/chippy-bbq-flavored-corn-chips-110g-690773.jpg",
    },
    {
        name: "Nova Cheddar Cheese",
        description: "Light and crispy multigrain snack with cheddar flavor",
        price: 15,
        category: "snacks",
        available: true,
        quantity: 70,
        barcode: "4800016129902",
        image: "https://www.oishi.com.ph/wp-content/uploads/2021/11/Nova-Country-Cheddar-40g.png",
    },
    {
        name: "Pic-A Cheese Crackers",
        description: "Crunchy cheese-flavored crackers",
        price: 10,
        category: "snacks",
        available: true,
        quantity: 90,
        barcode: "4800016151002",
        image: "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcSvkJZa-EHFGvS2AuJ3dGVJFk13kR6PlBk2Cg&s",
    },
    {
        name: "SkyFlakes Crackers",
        description: "Light and flaky saltine crackers, a Filipino staple",
        price: 8,
        category: "snacks",
        available: true,
        quantity: 100,
        barcode: "4800092160684",
        image: "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcQdKxVkWGZfXhSJqx2b0fPo16P_EZrNzV1cCA&s",
    },
    {
        name: "Fita Crackers",
        description: "Classic cracker that's perfect anytime",
        price: 8,
        category: "snacks",
        available: true,
        quantity: 95,
        barcode: "4800092130908",
        image: "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRE4gDtXK0HQgvhVnL4JdKp76QxdTfXbLV0WA&s",
    },
    {
        name: "Rebisco Crackers",
        description: "Lightly salted crackers for snacking",
        price: 7,
        category: "snacks",
        available: true,
        quantity: 85,
        barcode: "4800092161803",
        image: "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcSlqDwNYk0VqVRdRdI6hLqJY7kxR7TqBKFuSA&s",
    },
    {
        name: "Clover Chips Cheese",
        description: "Unique leaf-shaped corn snack with cheese",
        price: 12,
        category: "snacks",
        available: true,
        quantity: 65,
        barcode: "4800092162817",
        image: "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcT4U7Y0c9zVpVL-Bvwq1lT7fjJcKZ0u9O0D0Q&s",
    },
    {
        name: "Hansel Sandwich Choco",
        description: "Chocolate cream-filled sandwich biscuit",
        price: 8,
        category: "snacks",
        available: true,
        quantity: 75,
        barcode: "4800092132704",
        image: "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRXB0F0eOKYDSBkS3wHjFzE_ZQPJtU3L-KAyg&s",
    },
    {
        name: "Cream-O Vanilla",
        description: "Chocolate cookie sandwich with vanilla cream filling",
        price: 10,
        category: "snacks",
        available: true,
        quantity: 80,
        barcode: "4800092130304",
        image: "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcTB8GBU_fZnP-Rj5k_e5cY_mlAH1jIQk2Jwxw&s",
    },
    {
        name: "Lala Fish Crackers",
        description: "Crunchy fish-shaped crackers, salty and savory",
        price: 5,
        category: "snacks",
        available: true,
        quantity: 100,
        barcode: "4800016155901",
        image: "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcSbwF3uNPYqS9kJPZnPBqY6c0a4EzIiTKBvzQ&s",
    },
    {
        name: "Boy Bawang Cornick",
        description: "Super garlic-flavored deep fried corn nuts",
        price: 12,
        category: "snacks",
        available: true,
        quantity: 70,
        barcode: "4800092160028",
        image: "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRB1n_lF0sDeUqW2Hgo-xjlfNM-4MjfKaJGIQ&s",
    },
    {
        name: "Pillows Choco",
        description: "Pillow-shaped cereal snack with chocolate filling",
        price: 10,
        category: "snacks",
        available: true,
        quantity: 65,
        barcode: "4800016156304",
        image: "https://www.oishi.com.ph/wp-content/uploads/2021/11/Pillows-Choco-Filled-Crackers-24g.png",
    },
    {
        name: "V-Cut Cheese",
        description: "V-shaped potato chips with cheddar cheese flavor",
        price: 18,
        category: "snacks",
        available: true,
        quantity: 50,
        barcode: "4800016125300",
        image: "https://www.oishi.com.ph/wp-content/uploads/2021/11/V-Cut-Cheese-60g.png",
    },
    {
        name: "Piatos Sour Cream",
        description: "Crispy potato chips with sour cream and onion",
        price: 18,
        category: "snacks",
        available: true,
        quantity: 45,
        barcode: "4800016155307",
        image: "https://www.oishi.com.ph/wp-content/uploads/2021/11/Piattos-Sour-Cream-Onion-40g.png",
    },
    {
        name: "Nagaraya Original",
        description: "Crunchy coated peanuts with original garlic butter flavor",
        price: 15,
        category: "snacks",
        available: true,
        quantity: 60,
        barcode: "4800016112300",
        image: "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcQZ6nHKfWC4BnTJCQBJPLvVvJl4XzWZ0TQWbQ&s",
    },
    {
        name: "Presto Creams Vanilla",
        description: "Vanilla cream-filled sandwich cookies",
        price: 8,
        category: "snacks",
        available: true,
        quantity: 70,
        barcode: "4800092130106",
        image: "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcT0J-1c5L9yG1WvN8-71P8vl3Dh5rJB6W3q9Q&s",
    },
    {
        name: "Ding Dong Mixed Nuts",
        description: "Crunchy mixed nuts and cracker snack",
        price: 12,
        category: "snacks",
        available: true,
        quantity: 55,
        barcode: "4800092161506",
        image: "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcQgV2-4lTKXzTBjEKQRqYz8Kzjfwp2RPxPLdQ&s",
    },
    {
        name: "Oishi Bread Pan Cheese",
        description: "Toasted bread snack with cheese flavor",
        price: 10,
        category: "snacks",
        available: true,
        quantity: 75,
        barcode: "4800016156601",
        image: "https://www.oishi.com.ph/wp-content/uploads/2021/11/Bread-Pan-Cheese-42g.png",
    },
];

async function deleteAllSnacksInCanteen(canteenRef) {
    const snacksSnapshot = await canteenRef.collection("snacks").get();
    const batch = db.batch();
    snacksSnapshot.docs.forEach((doc) => {
        batch.delete(doc.ref);
    });
    if (snacksSnapshot.size > 0) {
        await batch.commit();
        console.log(`   🗑️  Deleted ${snacksSnapshot.size} old snacks`);
    }
}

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

            // Delete existing snacks first
            await deleteAllSnacksInCanteen(canteenRef);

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
