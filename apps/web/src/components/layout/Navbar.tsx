import React from "react";
import { fetchCategories } from "@/lib/api";
import MobileMenu from "@/components/layout/MobileMenu";

const Navbar = async () => {
  const categories = await fetchCategories();
  return <MobileMenu categories={categories} />;
};

export default Navbar;
