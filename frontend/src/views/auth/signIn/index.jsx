import React, { useState } from "react";
import { Navigate } from "react-router-dom";
import {
  Alert, AlertIcon, Box, Button, Flex, FormControl, FormLabel,
  Heading, Input, InputGroup, InputRightElement, Icon, Text,
  useColorModeValue,
} from "@chakra-ui/react";
import { MdOutlineRemoveRedEye } from "react-icons/md";
import { RiEyeCloseLine } from "react-icons/ri";
import DefaultAuth from "layouts/auth/Default";
import illustration from "assets/img/auth/auth.png";
import { useAuth } from "contexts/AuthContext";

function SignIn() {
  const { user, loading, login } = useAuth();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const textColor = useColorModeValue("navy.700", "white");
  const mutedColor = useColorModeValue("gray.500", "gray.400");
  const brandColor = useColorModeValue("brand.500", "brand.300");

  if (loading) return null;
  if (user) return <Navigate to="/admin/default" replace />;

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      await login(username, password);
    } catch (loginError) {
      setError(loginError.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <DefaultAuth illustrationBackground={illustration} image={illustration}>
      <Flex
        maxW={{ base: "100%", md: "max-content" }}
        w="100%"
        mx={{ base: "auto", lg: "0px" }}
        me="auto"
        h="100%"
        alignItems="start"
        justifyContent="center"
        mb={{ base: "30px", md: "60px" }}
        px={{ base: "25px", md: "0px" }}
        mt={{ base: "40px", md: "14vh" }}
        flexDirection="column"
      >
        <Box me="auto">
          <Heading color={textColor} fontSize="36px" mb="10px">Welcome back</Heading>
          <Text mb="36px" ms="4px" color={mutedColor} fontWeight="400" fontSize="md">
            Sign in to your Netwatch admin dashboard.
          </Text>
        </Box>

        <Box w={{ base: "100%", md: "420px" }} maxW="100%">
          {error && <Alert status="error" borderRadius="12px" mb="20px"><AlertIcon />{error}</Alert>}
          <form onSubmit={handleSubmit}>
            <FormControl isRequired mb="20px">
              <FormLabel color={textColor} fontSize="sm" fontWeight="500">Username</FormLabel>
              <Input
                value={username}
                onChange={(event) => setUsername(event.target.value)}
                placeholder="Admin username"
                autoComplete="username"
                size="lg"
                variant="auth"
              />
            </FormControl>

            <FormControl isRequired mb="24px">
              <FormLabel color={textColor} fontSize="sm" fontWeight="500">Password</FormLabel>
              <InputGroup size="lg">
                <Input
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="Enter your password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  variant="auth"
                />
                <InputRightElement>
                  <Icon
                    color={mutedColor}
                    cursor="pointer"
                    as={showPassword ? RiEyeCloseLine : MdOutlineRemoveRedEye}
                    onClick={() => setShowPassword((value) => !value)}
                  />
                </InputRightElement>
              </InputGroup>
            </FormControl>

            <Button
              type="submit"
              fontSize="sm"
              variant="brand"
              fontWeight="500"
              w="100%"
              h="50px"
              isLoading={submitting}
              mb="20px"
            >
              Sign In
            </Button>
          </form>
          <Text color={mutedColor} fontSize="sm">
            Private administrator access only.
          </Text>
          <Text color={brandColor} fontSize="xs" mt="24px">NETWATCH</Text>
        </Box>
      </Flex>
    </DefaultAuth>
  );
}

export default SignIn;
