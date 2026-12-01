export const totalItem = (cart) => {
  return cart.reduce((sum, product) => sum + product.quantity, 0);
};

export const totalPrice = (cart) => {
  return cart.reduce((total, product) => total + product.quantity * product.price, 0);
};

const CartReducer = (state, action) => {
  switch (action.type) {
    case "Add": {
      const { product } = action;
      // Always add as a new unique item with a cart-specific ID
      const newItem = {
        ...product,
        cartItemId: Date.now() + Math.random(), // Unique ID for cart item
        quantity: product.quantity || 1
      };
      return [...state, newItem];
    }

    case "Remove": {
      return state.filter(item => item.cartItemId !== action.cartItemId);
    }

    case "Increase": {
      return state.map(item => 
        item.cartItemId === action.cartItemId 
          ? { ...item, quantity: item.quantity + 1 }
          : item
      );
    }

    case "Decrease": {
      return state.map(item => {
        if (item.cartItemId === action.cartItemId) {
          const newQuantity = item.quantity - 1;
          return newQuantity > 0 ? { ...item, quantity: newQuantity } : null;
        }
        return item;
      }).filter(Boolean);
    }

    case "Clear": {
      return [];
    }

    default:
      return state;
  }
};

export default CartReducer;
