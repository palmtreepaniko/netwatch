import React from "react";
import { Icon } from "@chakra-ui/react";
import { MdBarChart, MdHome } from "react-icons/md";

import MainDashboard from "views/admin/default";
import DataTables from "views/admin/dataTables";
import SignIn from "views/auth/signIn";

const routes = [
  {
    name: "Network Overview",
    layout: "/admin",
    path: "/default",
    icon: <Icon as={MdHome} width="20px" height="20px" color="inherit" />,
    component: <MainDashboard />,
  },
  {
    name: "Data Tables",
    layout: "/admin",
    path: "/data-tables",
    icon: <Icon as={MdBarChart} width="20px" height="20px" color="inherit" />,
    component: <DataTables />,
  },
  {
    name: "Sign In",
    layout: "/auth",
    path: "/sign-in/default",
    component: <SignIn />,
  },
];

export default routes;
