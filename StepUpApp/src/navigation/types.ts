export type HomeStackParamList = {
  HomeMain: undefined;
  Product: { slug: string };
  Search: undefined;
};

export type ShopStackParamList = {
  ShopList: { category?: string } | undefined;
  Product: { slug: string };
  Search: undefined;
};

export type CartStackParamList = {
  CartMain: undefined;
  Checkout: undefined;
};

export type ProfileStackParamList = {
  ProfileMain: undefined;
  Login: undefined;
  Register: undefined;
  ForgotPassword: undefined;
  Orders: undefined;
  OrderDetail: { orderId: string };
  Wishlist: undefined;
  Addresses: undefined;
};

export type RootTabParamList = {
  Home: undefined;
  Shop: undefined;
  Cart: undefined;
  Profile: undefined;
};
