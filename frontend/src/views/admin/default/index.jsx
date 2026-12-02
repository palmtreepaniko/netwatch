
import React, { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";

import {
  Badge,
  Box,
  Button,
  Flex,
  FormControl,
  FormLabel,
  Heading,
  IconButton,
  Input,
  Select,
  SimpleGrid,
  Text,
  useColorModeValue,
} from "@chakra-ui/react";

import { MdDelete } from "react-icons/md";
import MiniStatistics from "components/card/MiniStatistics";

const API = process.env.REACT_APP_API_URL || "http://127.0.0.1:5000";
const apiFetch = (url, options = {}) => fetch(url, { ...options, credentials: "include" });

export default function Dashboard({ devicesPage = false } = {}) {
  const [searchParams] = useSearchParams();
  const searchTerm = (searchParams.get("search") || "").trim().toLowerCase();
  const [devices, setDevices] = useState([]);
  const [selectedDevice, setSelectedDevice] = useState(null);
  const [deviceStats, setDeviceStats] = useState({});
  const [results, setResults] = useState({});
  const [history, setHistory] = useState({});
  const [showHistory, setShowHistory] = useState({});
  const [serviceForms, setServiceForms] = useState({});
  const [serviceNames, setServiceNames] = useState({});
  const [servicePorts, setServicePorts] = useState({});
  const [serviceChecking, setServiceChecking] = useState({});

  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState("");
  const [ipAddress, setIpAddress] = useState("");
  const [deviceType, setDeviceType] = useState("Computer");

  const [checking, setChecking] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Theme colors
  const cardBg = useColorModeValue("white", "navy.800");
  const textColor = useColorModeValue("gray.700", "white");
  const formBg = useColorModeValue("gray.50", "navy.700");
  const errorBg = useColorModeValue("red.50", "red.900");
const errorColor = useColorModeValue("red.600", "red.100");

  // Button colors
  const checkButtonBg = useColorModeValue("brand.500", "purple.500");
  const checkButtonHover = useColorModeValue("brand.600", "purple.400");

  const historyButtonColor = useColorModeValue(
    "purple.500",
    "purple.200"
  );

  const historyButtonBorder = useColorModeValue(
    "purple.200",
    "purple.400"
  );

  const historyHoverBg = useColorModeValue(
    "purple.50",
    "whiteAlpha.100"
  );

  const deleteButtonColor = useColorModeValue(
    "red.500",
    "red.300"
  );

  const deleteHoverBg = useColorModeValue(
    "red.50",
    "whiteAlpha.100"
  );

  const loadDeviceStats = async (deviceList) => {
    try {
      const stats = {};

      for (const device of deviceList) {
        const response = await apiFetch(
          `${API}/api/devices/${device.id}/stats`
        );

        if (response.ok) {
          stats[device.id] = await response.json();
        }
      }

      setDeviceStats(stats);
    } catch (error) {
      console.error("Error loading device statistics:", error);
    }
  };

  // Load devices and their latest monitoring results
  const loadDevices = useCallback(async () => {
    try {
      const response = await apiFetch(`${API}/api/devices`);

      if (!response.ok) {
        throw new Error("Could not load devices.");
      }

      const data = await response.json();
      setDevices(data);
      loadDeviceStats(data);

      const latestResults = {};

      await Promise.all(
        data.map(async (device) => {
          try {
            const historyResponse = await apiFetch(
              `${API}/api/devices/${device.id}/history`
            );

            if (!historyResponse.ok) return;

            const historyData = await historyResponse.json();

            if (historyData.length > 0) {
              latestResults[device.id] = historyData[0];

              if (showHistory[device.id]) {
                setHistory((previous) => ({
                  ...previous,
                  [device.id]: historyData,
                }));
              }
            }
          } catch (error) {
            console.error("History error:", error);
          }
        })
      );
      setResults(latestResults);
      setError("");
    } catch (error) {
      console.error("Device loading error:", error);
      setError("Could not connect to the Netwatch server.");
    } finally {
      setLoading(false);
    }
  }, [showHistory]);

  // Automatically refresh every 30 seconds
  useEffect(() => {
    loadDevices();

    const interval = setInterval(() => {
      loadDevices();
    }, 30000);

    return () => clearInterval(interval);
  }, [loadDevices]);

  // Add a device
  const addDevice = async () => {
    if (!name || !ipAddress) {
      setError("Please enter a device name and IP address.");
      return;
    }

    try {
      const response = await apiFetch(`${API}/devices/add`, {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: new URLSearchParams({
          name: name,
          ip_address: ipAddress,
          device_type: deviceType,
        }),
      });

      if (!response.ok) {
        throw new Error("Could not add device.");
      }

      setName("");
      setIpAddress("");
      setDeviceType("Computer");
      setShowForm(false);
      setError("");

      await loadDevices();
    } catch (error) {
      setError("Could not add device.");
    }
  };

  // Delete a device
  const deleteDevice = async (id) => {
    if (!window.confirm("Are you sure you want to delete this device?")) {
      return;
    }

    try {
      const response = await apiFetch(`${API}/api/devices/${id}`, {
        method: "DELETE",
      });

      if (!response.ok) {
        throw new Error("Could not delete device.");
      }

      setResults((previous) => {
        const updated = { ...previous };
        delete updated[id];
        return updated;
      });

      setHistory((previous) => {
        const updated = { ...previous };
        delete updated[id];
        return updated;
      });

      setShowHistory((previous) => {
        const updated = { ...previous };
        delete updated[id];
        return updated;
      });

      await loadDevices();
    } catch (error) {
      setError("Could not delete device.");
    }
  };

  // Manually check a device
  const checkDevice = async (id) => {
    setChecking((previous) => ({
      ...previous,
      [id]: true,
    }));

    try {
      const response = await apiFetch(`${API}/api/devices/${id}/check`, {
        method: "POST",
      });

      if (!response.ok) {
        throw new Error("Check failed.");
      }

      const data = await response.json();

      setResults((previous) => ({
        ...previous,
        [id]: data,
      }));

      await loadHistory(id);
    } catch (error) {
      setError("Could not check this device.");
    } finally {
      setChecking((previous) => ({
        ...previous,
        [id]: false,
      }));
    }
  };

  // Load monitoring history
  const loadHistory = async (id) => {
    try {
      const response = await apiFetch(`${API}/api/devices/${id}/history`);

      if (!response.ok) {
        throw new Error("Could not load history.");
      }

      const data = await response.json();

      setHistory((previous) => ({
        ...previous,
        [id]: data,
      }));
    } catch (error) {
      console.error("History error:", error);
    }
  };

  // Show or hide history
  const toggleHistory = async (id) => {
    const isVisible = showHistory[id];

    setShowHistory((previous) => ({
      ...previous,
      [id]: !isVisible,
    }));

    if (!isVisible) {
      await loadHistory(id);
    }
  };


  // TCP service controls
  const toggleServiceForm = (id) => setServiceForms((p) => ({ ...p, [id]: !p[id] }));

  const addService = async (deviceId) => {
    const serviceName = (serviceNames[deviceId] || "").trim();
    const port = Number(servicePorts[deviceId]);
    if (!serviceName || !Number.isInteger(port) || port < 1 || port > 65535) {
      setError("Enter a service name and a valid TCP port (1–65535).");
      return;
    }
    try {
      const response = await apiFetch(`${API}/api/devices/${deviceId}/services`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: serviceName, port }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not add TCP service.");
      setServiceNames((p) => ({ ...p, [deviceId]: "" }));
      setServicePorts((p) => ({ ...p, [deviceId]: "" }));
      setServiceForms((p) => ({ ...p, [deviceId]: false }));
      setError("");
      await loadDevices();
    } catch (error) {
      setError(error.message || "Could not add TCP service.");
    }
  };

  const deleteService = async (serviceId) => {
    if (!window.confirm("Delete this TCP service monitor?")) return;
    try {
      const response = await apiFetch(`${API}/api/services/${serviceId}`, { method: "DELETE" });
      if (!response.ok) throw new Error("Could not delete TCP service.");
      await loadDevices();
    } catch (error) {
      setError(error.message || "Could not delete TCP service.");
    }
  };

  const checkService = async (serviceId) => {
    setServiceChecking((p) => ({ ...p, [serviceId]: true }));
    try {
      const response = await apiFetch(`${API}/api/services/${serviceId}/check`, { method: "POST" });
      if (!response.ok) throw new Error("TCP service check failed.");
      await loadDevices();
    } catch (error) {
      setError(error.message || "Could not check TCP service.");
    } finally {
      setServiceChecking((p) => ({ ...p, [serviceId]: false }));
    }
  };

  // Dashboard statistics
  const total = devices.length;
  const filteredDevices = devices.filter((device) =>
    [device.name, device.ip_address, device.device_type].some((value) =>
      String(value || "").toLowerCase().includes(searchTerm)
    )
  );

  const online = devices.filter(
    (device) => results[device.id]?.status === "Online"
  ).length;

  const offline = devices.filter(
    (device) => results[device.id]?.status === "Offline"
  ).length;

  const latencyValues = devices
    .map((device) => results[device.id]?.latency)
    .filter(
      (latency) => latency !== null && latency !== undefined
    );

  const averageLatency =
    latencyValues.length > 0
      ? (
          latencyValues.reduce(
            (total, latency) => total + Number(latency),
            0
          ) / latencyValues.length
        ).toFixed(2)
      : "0";

  if (selectedDevice) {
    const device = devices.find((item) => item.id === selectedDevice.id) || selectedDevice;

    return (
      <Box pt={{ base: "120px", md: "80px" }}>
        <Flex align="center" gap="12px" mb="25px" wrap="wrap">
          <Button variant="outline" borderRadius="12px" onClick={() => setSelectedDevice(null)}>
            {devicesPage ? "Back to Devices" : "Back to Network Overview"}
          </Button>
          <Box flex="1">
            <Heading size="lg" color={textColor}>{device.name}</Heading>
            <Text color="gray.500" mt="4px">{device.ip_address} · {device.device_type}</Text>
          </Box>
          <Button
            size="sm"
            bg={checkButtonBg}
            color="white"
            _hover={{ bg: checkButtonHover }}
            borderRadius="10px"
            isLoading={checking[device.id]}
            onClick={() => checkDevice(device.id)}
          >
            Check Device
          </Button>
          <Button
            size="sm"
            variant="outline"
            color={historyButtonColor}
            borderColor={historyButtonBorder}
            _hover={{ bg: historyHoverBg }}
            borderRadius="10px"
            onClick={() => toggleHistory(device.id)}
          >
            {showHistory[device.id] ? "Hide History" : "History"}
          </Button>
        </Flex>

        {error && (
          <Box bg={errorBg} color={errorColor} p="12px" borderRadius="10px" mb="20px">
            {error}
          </Box>
        )}

        {showHistory[device.id] && (
          <Box bg={cardBg} p="25px" borderRadius="20px" boxShadow="sm" mb="20px">
            <Heading size="md" mb="15px" color={textColor}>Monitoring History</Heading>
            {(history[device.id] || []).length === 0 ? (
              <Text color="gray.500" fontSize="sm">No monitoring history available.</Text>
            ) : (history[device.id] || []).map((item) => (
              <Flex key={item.id} justify="space-between" py="8px" gap="12px" wrap="wrap"
                borderBottom="1px solid" borderColor="gray.100">
                <Badge colorScheme={item.status === "Online" ? "green" : "red"}>{item.status}</Badge>
                <Text fontSize="sm" color="gray.500">
                  {item.latency !== null ? `${item.latency} ms` : "N/A"}
                </Text>
                <Text fontSize="sm" color="gray.500">{item.checked_at}</Text>
              </Flex>
            ))}
          </Box>
        )}

        <Box bg={cardBg} p="25px" borderRadius="20px" boxShadow="sm">
          <Flex justify="space-between" align="center" mb="20px" wrap="wrap" gap="10px">
            <Box>
              <Heading size="md" color={textColor}>TCP Services</Heading>
              <Text color="gray.500" fontSize="sm" mt="5px">
                Monitor individual TCP ports on this device.
              </Text>
            </Box>
            <Button size="sm" colorScheme="purple" borderRadius="10px" onClick={() => toggleServiceForm(device.id)}>
              {serviceForms[device.id] ? "Cancel" : "+ Add TCP Service"}
            </Button>
          </Flex>

          {serviceForms[device.id] && (
            <SimpleGrid columns={{ base: 1, md: 3 }} spacing="15px" mb="15px">
              <FormControl>
                <FormLabel>Service name</FormLabel>
                <Input placeholder="e.g. SSH" value={serviceNames[device.id] || ""}
                  onChange={(e) => setServiceNames((p) => ({ ...p, [device.id]: e.target.value }))} />
              </FormControl>
              <FormControl>
                <FormLabel>TCP port</FormLabel>
                <Input type="number" min="1" max="65535" placeholder="e.g. 22"
                  value={servicePorts[device.id] || ""}
                  onChange={(e) => setServicePorts((p) => ({ ...p, [device.id]: e.target.value }))} />
              </FormControl>
              <Flex align="end">
                <Button colorScheme="purple" onClick={() => addService(device.id)}>Save Service</Button>
              </Flex>
            </SimpleGrid>
          )}

          {(device.services || []).length === 0 ? (
            <Text color="gray.500" fontSize="sm">No TCP services configured for this device.</Text>
          ) : (device.services || []).map((service) => (
            <Flex key={service.id} align="center" justify="space-between" wrap="wrap" gap="10px"
              py="12px" borderTop="1px solid" borderColor="gray.200">
              <Box minW="120px">
                <Text fontSize="sm" fontWeight="600" color={textColor}>{service.name}</Text>
                <Text fontSize="xs" color="gray.500">TCP/{service.port}</Text>
              </Box>
              <Flex align="center" gap="10px">
                <Badge colorScheme={service.status === "Online" ? "green" : service.status === "Offline" ? "red" : "gray"}>
                  {service.status || "Unknown"}
                </Badge>
                <Text fontSize="xs" color="gray.500">
                  {service.latency !== null && service.latency !== undefined ? `${service.latency} ms` : "N/A"}
                </Text>
                <Button size="xs" variant="outline" colorScheme="purple" isLoading={serviceChecking[service.id]}
                  onClick={() => checkService(service.id)}>Check</Button>
                <IconButton size="xs" variant="ghost" color={deleteButtonColor} aria-label="Delete TCP service"
                  icon={<MdDelete size={16} />} onClick={() => deleteService(service.id)} />
              </Flex>
            </Flex>
          ))}
        </Box>
      </Box>
    );
  }

  return (
    <Box pt={{ base: "120px", md: "80px" }}>
      {/* Page heading */}
      <Flex
        justify="space-between"
        align="center"
        mb="25px"
        wrap="wrap"
        gap="15px"
      >
        <Box>
          <Heading size="lg" color={textColor}>
            {devicesPage ? "Network Devices" : "Network Overview"}
          </Heading>

          <Text color="gray.500" mt="5px">
            {devicesPage ? "View and manage your registered network devices." : "Monitor and manage your network devices."}
          </Text>
        </Box>

        <Flex gap="10px">
          <Button
            colorScheme="gray"
            variant="outline"
            borderRadius="12px"
            onClick={loadDevices}
          >
            Refresh
          </Button>

          <Button
            colorScheme="brand"
            borderRadius="12px"
            onClick={() => setShowForm(!showForm)}
          >
            {showForm ? "Cancel" : "+ Add Device"}
          </Button>
        </Flex>
      </Flex>

      {/* Error message */}
{error && (
  <Box
    bg={errorBg}
    color={errorColor}
    p="12px"
    borderRadius="10px"
    mb="20px"
  >
    {error}
  </Box>
)}

      {!devicesPage && (
        <>
        {/* Statistics */}
        <SimpleGrid
          columns={{ base: 1, md: 2, lg: 4 }}
          gap="20px"
          mb="25px"
        >
          <MiniStatistics name="Total Devices" value={total} />
          <MiniStatistics name="Online Devices" value={online} />
          <MiniStatistics name="Offline Devices" value={offline} />
          <MiniStatistics
            name="Average Latency"
            value={`${averageLatency} ms`}
          />
        </SimpleGrid>
        </>
      )}

      {/* Add device form */}
      {showForm && (
        <Box
          bg={cardBg}
          p="25px"
          borderRadius="20px"
          mb="25px"
          boxShadow="sm"
        >
          <Heading size="md" mb="20px" color={textColor}>
            Add New Device
          </Heading>

          <SimpleGrid columns={{ base: 1, md: 3 }} gap="15px">
            <FormControl>
              <FormLabel>Device Name</FormLabel>
              <Input
                placeholder="e.g. My Computer"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </FormControl>

            <FormControl>
              <FormLabel>IP Address</FormLabel>
              <Input
                placeholder="e.g. 192.168.1.1"
                value={ipAddress}
                onChange={(e) => setIpAddress(e.target.value)}
              />
            </FormControl>

            <FormControl>
              <FormLabel>Device Type</FormLabel>
              <Select
                value={deviceType}
                onChange={(e) => setDeviceType(e.target.value)}
              >
                <option value="Computer">Computer</option>
                <option value="Router">Router</option>
                <option value="Switch">Switch</option>
                <option value="Server">Server</option>
                <option value="Printer">Printer</option>
                <option value="Other">Other</option>
              </Select>
            </FormControl>
          </SimpleGrid>

          <Button
            mt="20px"
            colorScheme="brand"
            borderRadius="12px"
            onClick={addDevice}
          >
            Save Device
          </Button>
        </Box>
      )}

      {devicesPage && (
      <>
      {/* Devices section */}
      <Box
        bg={cardBg}
        p="25px"
        borderRadius="20px"
        boxShadow="sm"
      >
        <Flex justify="space-between" align="center" mb="20px">
          <Box>
            <Heading size="md" color={textColor}>
              Network Devices
            </Heading>

            <Text color="gray.500" fontSize="sm" mt="5px">
              Your registered network devices
            </Text>
          </Box>

          <Badge
            colorScheme="purple"
            px="10px"
            py="5px"
            borderRadius="8px"
          >
            {total} Devices
          </Badge>
        </Flex>

        {loading ? (
          <Text color="gray.500">Loading devices...</Text>
        ) : filteredDevices.length === 0 ? (
          <Text color="gray.500">
            {searchTerm ? "No devices match your search." : "No devices added yet. Click Add Device to get started."}
          </Text>
        ) : (
          <Box overflowX="auto">
            <Box minW="950px">
              {/* Table header */}
              <SimpleGrid
                columns={7}
                spacing="15px"
                p="12px"
                bg={formBg}
                borderRadius="10px"
                mb="10px"
              >
                <Text fontWeight="600" fontSize="sm">Name</Text>
                <Text fontWeight="600" fontSize="sm">IP Address</Text>
                <Text fontWeight="600" fontSize="sm">Type</Text>
                <Text fontWeight="600" fontSize="sm">Status</Text>
                <Text fontWeight="600" fontSize="sm">Uptime</Text>
                <Text fontWeight="600" fontSize="sm">Total Checks</Text>
                <Text fontWeight="600" fontSize="sm">Actions</Text>
              </SimpleGrid>

              {filteredDevices.map((device) => {
  const result = results[device.id];
  const stats = deviceStats[device.id];

  return (
    <Box key={device.id} mb="15px">
      <SimpleGrid
        columns={7}
        spacing="15px"
        alignItems="center"
        p="12px"
        borderBottom="1px solid"
        borderColor="gray.100"
      >
        {/* Device name */}
        <Text fontWeight="600" color={textColor}>
          {device.name}
        </Text>

        {/* IP address */}
        <Text color="gray.500" fontSize="sm">
          {device.ip_address}
        </Text>

        {/* Device type */}
        <Text color="gray.500" fontSize="sm">
          {device.device_type}
        </Text>

        {/* Status */}
        <Box>
          <Badge
            colorScheme={
              result?.status === "Online"
                ? "green"
                : result?.status === "Offline"
                ? "red"
                : "gray"
            }
            borderRadius="8px"
            px="8px"
            py="5px"
          >
            {result?.status || "Unknown"}
          </Badge>
        </Box>

        {/* Uptime */}
        <Text color={textColor} fontSize="sm" fontWeight="600">
          {stats?.uptime ?? 0}%
        </Text>

        {/* Total checks */}
        <Text color="gray.500" fontSize="sm">
          {stats?.total_checks ?? 0}
        </Text>

        {/* Actions */}
        <Flex gap="6px" align="center" wrap="nowrap">
          <IconButton
            size="sm"
            variant="ghost"
            color={historyButtonColor}
            _hover={{ bg: historyHoverBg }}
            borderRadius="10px"
            aria-label="Device details"
            title="Device details"
            icon={
              <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="currentColor" viewBox="0 0 16 16">
                <path d="M8 15A7 7 0 1 1 8 1a7 7 0 0 1 0 14m0 1A8 8 0 1 0 8 0a8 8 0 0 0 0 16"/>
                <path d="m8.93 6.588-2.29.287-.082.38.45.083c.294.07.352.176.288.469l-.738 3.468c-.194.897.105 1.319.808 1.319.545 0 1.178-.252 1.465-.598l.088-.416c-.2.176-.492.246-.686.246-.275 0-.375-.193-.304-.533zM9 4.5a1 1 0 1 1-2 0 1 1 0 0 1 2 0"/>
              </svg>
            }
            onClick={() => setSelectedDevice(device)}
          />
          <IconButton
            size="sm"
            variant="ghost"
            color={deleteButtonColor}
            _hover={{ bg: deleteHoverBg }}
            borderRadius="10px"
            aria-label="Delete device"
            icon={<MdDelete size={18} />}
            onClick={() => deleteDevice(device.id)}
          />
        </Flex>
      </SimpleGrid>


    </Box>
  );
})}
            </Box>
          </Box>
        )}
      </Box>
      </>
      )}
    </Box>
  );
}
