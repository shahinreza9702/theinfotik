import React from "react";
import { fetchCategories } from "@/lib/api";
import MainNav from "@/components/layout/MainNav";

const Navbar = async () => {
  const categories = await fetchCategories();
  return <MainNav categories={categories} />;
};

export default Navbar;
