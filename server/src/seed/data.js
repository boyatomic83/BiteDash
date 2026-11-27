export const CENTER = { lat: 12.9352, lng: 77.6245 };

// prepMedian drives the historical orders so Smart ETA differs per restaurant.
export const RESTAURANTS = [
  {
    owner: "owner1@demo.com", ownerName: "Gurpreet Singh",
    name: "Punjab Tadka", cuisine: "north indian", address: "5th Block, Koramangala",
    lat: 12.9345, lng: 77.6190, ratingAvg: 4.4, prepMedian: 16,
    items: [
      ["Paneer Butter Masala", "Cottage cheese in a rich tomato-butter gravy", 260, true, ["cheesy", "comfort"]],
      ["Dal Makhani", "Black lentils slow-cooked overnight with cream", 220, true, ["comfort", "mild"]],
      ["Butter Chicken", "Tandoori chicken in velvety makhani sauce", 320, false, ["comfort", "mild"]],
      ["Chole Bhature", "Spicy chickpea curry with two fluffy bhature", 180, true, ["spicy", "fried", "breakfast"]],
      ["Amritsari Fish Fry", "Gram-flour battered fish, carom and chilli", 340, false, ["spicy", "fried"]],
      ["Paneer Tikka", "Char-grilled paneer, peppers and onion", 240, true, ["spicy", "high protein"]],
      ["Garlic Naan", "Tandoor-baked naan with garlic butter", 60, true, ["quick bite"]],
      ["Chicken Tikka Masala", "Smoky chicken tikka in a spicy masala", 330, false, ["spicy", "high protein"]],
      ["Lassi", "Thick sweet Punjabi yogurt drink", 90, true, ["sweet", "light"]],
    ],
  },
  {
    owner: "owner2@demo.com", ownerName: "Lakshmi Rao",
    name: "Udupi Express", cuisine: "south indian", address: "80 Feet Road, Koramangala",
    lat: 12.9398, lng: 77.6268, ratingAvg: 4.6, prepMedian: 10,
    items: [
      ["Masala Dosa", "Crispy dosa with spiced potato, chutney and sambar", 110, true, ["breakfast", "comfort"]],
      ["Idli Vada Combo", "Two idlis and a medu vada with sambar", 90, true, ["breakfast", "light"]],
      ["Rava Onion Dosa", "Lacy semolina dosa with onions and green chilli", 130, true, ["spicy", "breakfast"]],
      ["Ghee Podi Idli", "Mini idlis tossed in ghee and gunpowder", 120, true, ["spicy", "quick bite"]],
      ["Bisi Bele Bath", "Karnataka-style spiced lentil rice", 140, true, ["spicy", "comfort"]],
      ["Curd Rice", "Cooling tempered curd rice with pomegranate", 100, true, ["mild", "light", "healthy"]],
      ["Filter Coffee", "Strong decoction with frothy milk", 60, true, ["quick bite"]],
      ["Egg Dosa", "Dosa topped with masala omelette", 140, false, ["high protein", "breakfast"]],
      ["Kesari Bath", "Semolina pudding with saffron and ghee", 80, true, ["sweet"]],
    ],
  },
  {
    owner: "owner3@demo.com", ownerName: "Kevin Lim",
    name: "Wok This Way", cuisine: "chinese", address: "Jyoti Nivas College Road",
    lat: 12.9302, lng: 77.6155, ratingAvg: 4.2, prepMedian: 14,
    items: [
      ["Veg Hakka Noodles", "Wok-tossed noodles with crunchy vegetables", 180, true, ["quick bite", "mild"]],
      ["Chilli Paneer Dry", "Crispy paneer, peppers, Szechuan chilli", 230, true, ["spicy", "fried"]],
      ["Chicken Manchurian", "Fried chicken in tangy Manchurian gravy", 260, false, ["spicy", "fried"]],
      ["Schezwan Fried Rice", "Fiery fried rice with Schezwan sauce", 190, true, ["spicy"]],
      ["Chilli Chicken", "Indo-Chinese classic with green chillies", 270, false, ["spicy", "high protein"]],
      ["Veg Momos", "Steamed dumplings with spicy red chutney", 150, true, ["light", "quick bite"]],
      ["Chicken Momos", "Juicy steamed chicken dumplings", 180, false, ["high protein", "quick bite"]],
      ["Hot & Sour Soup", "Peppery soup with tofu and mushrooms", 140, true, ["spicy", "light"]],
      ["Honey Chilli Potato", "Crispy potato fingers, honey-chilli glaze", 170, true, ["sweet", "fried", "sharing"]],
    ],
  },
  {
    owner: "owner4@demo.com", ownerName: "Marco Rossi",
    name: "Napoli Slice", cuisine: "italian", address: "1st Block, Koramangala",
    lat: 12.9280, lng: 77.6330, ratingAvg: 4.3, prepMedian: 18,
    items: [
      ["Margherita Pizza", "San Marzano tomato, fior di latte, basil", 299, true, ["cheesy", "sharing"]],
      ["Pepperoni Pizza", "Spicy pepperoni and mozzarella", 399, false, ["cheesy", "spicy", "sharing"]],
      ["Penne Arrabbiata", "Penne in a fiery garlic-tomato sauce", 280, true, ["spicy"]],
      ["Alfredo Pasta", "Fettuccine in creamy parmesan sauce", 320, true, ["cheesy", "comfort", "mild"]],
      ["Chicken Pesto Pasta", "Basil pesto, grilled chicken, pine nuts", 360, false, ["high protein"]],
      ["Garlic Bread", "Toasted baguette with herb garlic butter", 140, true, ["quick bite", "cheesy"]],
      ["Caprese Salad", "Tomato, mozzarella, basil, olive oil", 240, true, ["healthy", "light"]],
      ["Tiramisu", "Espresso-soaked ladyfingers, mascarpone", 220, true, ["sweet"]],
      ["Farmhouse Pizza", "Peppers, onion, mushroom, olives", 349, true, ["cheesy", "sharing"]],
    ],
  },
  {
    owner: "owner5@demo.com", ownerName: "Imran Qureshi",
    name: "Biryani Bhai", cuisine: "biryani", address: "HSR Layout Sector 7",
    lat: 12.9125, lng: 77.6400, ratingAvg: 4.5, prepMedian: 25,
    items: [
      ["Hyderabadi Chicken Biryani", "Dum-cooked basmati with spiced chicken", 320, false, ["spicy", "comfort"]],
      ["Mutton Biryani", "Slow-cooked tender mutton and saffron rice", 420, false, ["spicy", "sharing"]],
      ["Veg Dum Biryani", "Seasonal vegetables layered with basmati", 240, true, ["spicy", "comfort"]],
      ["Paneer Biryani", "Paneer tikka layered with fragrant rice", 270, true, ["spicy", "high protein"]],
      ["Egg Biryani", "Masala eggs on dum biryani rice", 230, false, ["high protein"]],
      ["Chicken 65", "Fiery deep-fried chicken bites", 250, false, ["spicy", "fried", "quick bite"]],
      ["Mirchi Ka Salan", "Tangy chilli and peanut curry", 120, true, ["spicy"]],
      ["Double Ka Meetha", "Hyderabadi bread pudding", 130, true, ["sweet"]],
      ["Family Biryani Bucket", "Serves 4, chicken biryani with raita", 450, false, ["sharing", "comfort"]],
    ],
  },
  {
    owner: "owner6@demo.com", ownerName: "Ananya Mehta",
    name: "Sugar Rush", cuisine: "desserts", address: "Forum Mall Road, Koramangala",
    lat: 12.9370, lng: 77.6120, ratingAvg: 4.7, prepMedian: 8,
    items: [
      ["Belgian Chocolate Waffle", "Crisp waffle, molten Belgian chocolate", 190, true, ["sweet", "comfort"]],
      ["Gulab Jamun (2 pc)", "Warm syrup-soaked milk dumplings", 80, true, ["sweet", "quick bite"]],
      ["Red Velvet Pastry", "Cream cheese frosting, cocoa sponge", 150, true, ["sweet"]],
      ["Mango Cheesecake", "Baked cheesecake with Alphonso mango", 220, true, ["sweet", "cheesy"]],
      ["Brownie with Ice Cream", "Fudgy brownie, vanilla scoop", 180, true, ["sweet", "comfort"]],
      ["Rasmalai (2 pc)", "Soft chenna discs in saffron milk", 120, true, ["sweet", "light"]],
      ["Fruit Yogurt Bowl", "Greek yogurt, berries, granola, honey", 170, true, ["healthy", "light", "breakfast"]],
      ["Kulfi Falooda", "Malai kulfi, vermicelli, rose syrup", 160, true, ["sweet"]],
    ],
  },
];

export const CUSTOMERS = [
  { email: "asha@demo.com", name: "Asha", address: "12, 4th Cross, 6th Block, Koramangala", lat: 12.9365, lng: 77.6230 },
  { email: "rahul@demo.com", name: "Rahul", address: "301, Maple Residency, 8th Block, Koramangala", lat: 12.9410, lng: 77.6195 },
  { email: "priya@demo.com", name: "Priya", address: "22, 17th Main, 3rd Block, Koramangala", lat: 12.9290, lng: 77.6270 },
];

export const DRIVERS = [
  { email: "driver1@demo.com", name: "Ravi (Driver)", lat: 12.9330, lng: 77.6220 },
  { email: "driver2@demo.com", name: "Suresh (Driver)", lat: 12.9380, lng: 77.6300 },
];

export const DEMO_PASSWORD = "demo1234";
