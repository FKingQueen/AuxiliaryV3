# Snack Ordering App - Auxiliary V3

A mobile-based snack ordering system built with React Native Expo for university students to browse, order, and manage snacks from campus canteens.

## Features

### 1. User Authentication
- Email/password registration and login
- Firebase Authentication integration
- Persistent login session management
- Logout functionality

### 2. Main Navigation Tabs
- **Home Tab**: Browse and search snacks by canteen
- **Cart Tab**: Manage shopping cart and place orders
- **Account Tab**: View order history, purchases, and analytics

### 3. Header Navigation
- **Barcode Scanner**: Scan product barcodes (coming soon)
- **Canteen Selection**: Choose from 5 different university canteens

### 4. Home Tab - Product Browsing
- Display snacks available in selected canteen
- Show product details (name, price, description)
- Add to Cart button
- Order Immediately button with payment options

### 5. Cart Tab - Order Management
- View all items in shopping cart
- Adjust quantity for each item
- Remove items from cart
- Calculate total price
- Checkout with payment options:
  - Online Payment (GCash)
  - Pay at Canteen Cashier

### 6. Account Tab - Order Management & Analytics
- **Pre-Orders Tab**: View all pending and completed pre-orders
  - Order ID and payment status
  - Order date and total price
  - View order details
  
- **Purchases Tab**: View all completed purchases
  - Snack name, quantity, and price
  - Purchase date
  - Buy Again option
  
- **Analytics Tab**: Monthly expense tracking
  - Total monthly expense
  - Total orders count
  - Total purchases count

## Project Structure

```
auxiliaryV3/
├── app/
│   ├── _layout.tsx              # Root layout with auth context
│   ├── auth/
│   │   └── index.tsx            # Login/Sign-up screen
│   └── (tabs)/
│       ├── _layout.tsx          # Tab navigation layout
│       ├── index.jsx            # Home screen
│       ├── cart.jsx             # Cart screen
│       └── account.jsx          # Account screen
├── components/
│   └── Header.js                # Header with canteen selection
├── context/
│   ├── AuthContext.js           # Authentication context
│   └── CartContext.js           # Shopping cart context
├── services/
│   ├── authService.js           # Firebase authentication
│   └── firestoreService.js      # Firestore database operations
├── app.json                     # Expo configuration
└── package.json                 # Dependencies
```

## Tech Stack

- **Frontend**: React Native with Expo
- **Navigation**: Expo Router (file-based routing)
- **Backend**: Firebase
  - Authentication: Firebase Auth
  - Database: Firestore
- **State Management**: React Context API
- **UI**: React Native components with custom styles

## Getting Started

### Prerequisites
- Node.js and npm installed
- Expo CLI installed globally: `npm install -g expo-cli`

### Installation

1. Navigate to the project directory:
   ```bash
   cd auxiliaryV3
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. Start the development server:
   ```bash
   npm start
   ```

4. Run on your device:
   - **Android**: `npm run android`
   - **iOS**: `npm run ios`
   - **Web**: `npm run web`

## Firebase Configuration

The app uses the following Firebase configuration:
- **API Key**: AIzaSyBlWZgdXtpazbS78zC4iAsv4xiHDCPnKCU
- **Project ID**: auxiliary-app
- **Auth Domain**: auxiliary-app.firebaseapp.com

### Firestore Collections

- **users**: User profiles and settings
- **canteens**: Available university canteens
- **snacks**: Available snacks per canteen
- **orders**: Pre-orders and order history
- **purchases**: Completed purchases

## API Usage

### Authentication Service
- `registerUser(email, password)`: Create new account
- `loginUser(email, password)`: Log in user
- `logoutUser()`: Log out current user
- `subscribeToAuthChanges(callback)`: Listen to auth state changes

### Firestore Service
- `getSnacksByCanteen(canteenId)`: Fetch snacks for a canteen
- `getAllCanteens()`: Fetch all available canteens
- `createPreOrder(userId, items, totalPrice, paymentMethod)`: Create order
- `getUserOrders(userId)`: Get user's pre-orders
- `getUserPurchases(userId)`: Get user's purchase history

## Context Providers

### AuthContext
Provides:
- `user`: Current authenticated user
- `loading`: Loading state during auth initialization

### CartContext
Provides:
- `cartItems`: Array of items in cart
- `selectedCanteen`: Currently selected canteen
- `addToCart(item)`: Add item to cart
- `removeFromCart(itemId)`: Remove item from cart
- `updateQuantity(itemId, quantity)`: Update item quantity
- `clearCart()`: Empty the cart
- `getTotalPrice()`: Calculate total cart price

## Future Enhancements

- Barcode scanning integration
- Real-time order tracking
- Payment gateway integration (GCash)
- Push notifications for order status
- Advanced search and filtering
- Favorite snacks list
- User reviews and ratings
- Order recommendations based on history

## Development

- Build errors can be checked by running: `npm run lint` or check VS Code problems panel
- Hot reload is enabled - changes will reflect automatically

- [development build](https://docs.expo.dev/develop/development-builds/introduction/)
- [Android emulator](https://docs.expo.dev/workflow/android-studio-emulator/)
- [iOS simulator](https://docs.expo.dev/workflow/ios-simulator/)
- [Expo Go](https://expo.dev/go), a limited sandbox for trying out app development with Expo

You can start developing by editing the files inside the **app** directory. This project uses [file-based routing](https://docs.expo.dev/router/introduction).

## Get a fresh project

When you're ready, run:

```bash
npm run reset-project
```

This command will move the starter code to the **app-example** directory and create a blank **app** directory where you can start developing.

## Learn more

To learn more about developing your project with Expo, look at the following resources:

- [Expo documentation](https://docs.expo.dev/): Learn fundamentals, or go into advanced topics with our [guides](https://docs.expo.dev/guides).
- [Learn Expo tutorial](https://docs.expo.dev/tutorial/introduction/): Follow a step-by-step tutorial where you'll create a project that runs on Android, iOS, and the web.

## Join the community

Join our community of developers creating universal apps.

- [Expo on GitHub](https://github.com/expo/expo): View our open source platform and contribute.
- [Discord community](https://chat.expo.dev): Chat with Expo users and ask questions.
