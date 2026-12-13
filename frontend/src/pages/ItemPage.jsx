import axios from "axios";
import { addDays, format } from "date-fns";
import { increment, onValue, push, ref, remove, set, update } from "firebase/database";
import { useCallback, useEffect, useRef, useState } from "react";
import { ToastContainer, toast } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";

import { AppShell } from "@/components/AppShell";
import { AddItemForm } from "@/components/items/AddItemForm";
import { CameraScanner } from "@/components/items/CameraScanner";
import { FoodItemsTable } from "@/components/items/FoodItemsTable";
import { NotificationSettingsDialog } from "@/components/items/NotificationSettingsDialog";
import { API_URL, ML_API_URL } from "@/config";
import { database } from "@/firebaseConfig";
import { formatExpiryDate, getDaysUntilExpiry, parseExpiryDate } from "@/lib/dateUtils";
import { logFoodEvent } from "@/lib/sqlAudit";
import { useAuth } from "@/UserContext";

function getMillisecondsUntilTime(hour, minute, period) {
  const now = new Date();
  const targetTime = new Date();

  let hour24 = parseInt(hour, 10);
  if (period === "PM" && hour24 !== 12) hour24 += 12;
  if (period === "AM" && hour24 === 12) hour24 = 0;

  targetTime.setHours(hour24, parseInt(minute, 10), 0, 0);
  if (targetTime <= now) {
    targetTime.setDate(targetTime.getDate() + 1);
  }

  return targetTime.getTime() - now.getTime();
}

const INITIAL_ITEM_STATE = {
  name: "",
  category: "Produce",
  quantity: "",
  unit: "pcs",
  expiryDate: null,
};

function ItemPage() {
  const { user } = useAuth();
  const userId = user?.uid || null;

  const [notificationsEnabled, setNotificationsEnabled] = useState(false);
  const [notificationTime, setNotificationTime] = useState({
    hour: "09",
    minute: "00",
    period: "AM",
  });
  const [isNotificationScheduled, setIsNotificationScheduled] = useState(false);

  const [isScannerModalOpen, setIsScannerModalOpen] = useState(false);
  const [isCameraOpen, setIsCameraOpen] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isUploadingOcr, setIsUploadingOcr] = useState(false);
  const [detectedItems, setDetectedItems] = useState([]);

  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const streamRef = useRef(null);

  const [foodItems, setFoodItems] = useState([]);
  const [editingItemId, setEditingItemId] = useState(null);
  const [newItem, setNewItem] = useState(INITIAL_ITEM_STATE);
  const loggedExpiredIdsRef = useRef(new Set());

  useEffect(() => {
    if (!userId) {
      setFoodItems([]);
      return;
    }

    const foodItemsRef = ref(database, `users/${userId}/foodItems`);
    const unsubItems = onValue(foodItemsRef, (snapshot) => {
      const items = [];
      snapshot.forEach((childSnapshot) => {
        items.push({ id: childSnapshot.key, ...childSnapshot.val() });
      });
      setFoodItems(items);
    });

    const userPrefsRef = ref(database, `users/${userId}/preferences`);
    const unsubPrefs = onValue(userPrefsRef, (snapshot) => {
      const prefs = snapshot.val();
      setNotificationsEnabled(prefs?.notifications ?? false);
      setIsNotificationScheduled(prefs?.isScheduled ?? false);
      setNotificationTime({
        hour: prefs?.notificationTime?.hour || "09",
        minute: prefs?.notificationTime?.minute || "00",
        period: prefs?.notificationTime?.period || "AM",
      });
    });

    return () => {
      unsubItems();
      unsubPrefs();
    };
  }, [userId]);

  useEffect(() => {
    if (!userId || foodItems.length === 0) return;

    foodItems.forEach((item) => {
      const daysLeft = getDaysUntilExpiry(item.expiryDate);
      if (
        daysLeft !== null &&
        daysLeft < 0 &&
        !item.expiryLoggedToSql &&
        !loggedExpiredIdsRef.current.has(item.id)
      ) {
        loggedExpiredIdsRef.current.add(item.id);
        logFoodEvent({
          item_name: item.name,
          category: item.category || "Other",
          action: "expired",
          quantity: Number(item.quantity) || 1,
          actor_email: user?.email || "",
        }).then((ok) => {
          if (ok) {
            update(ref(database, `users/${userId}/foodItems/${item.id}`), {
              expiryLoggedToSql: true,
            }).catch(() => {});
          }
        });
      }
    });
  }, [foodItems, user?.email, userId]);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setIsCameraOpen(false);
  }, []);

  useEffect(() => {
    return () => stopCamera();
  }, [stopCamera]);

  const startCamera = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          width: { ideal: 1280 },
          height: { ideal: 720 },
          facingMode: "environment",
        },
        audio: false,
      });

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        streamRef.current = stream;
        setIsCameraOpen(true);
        await videoRef.current.play();
        toast.success("Camera started successfully");
      }
    } catch (error) {
      console.error("Camera error:", error);
      toast.error("Failed to access camera: " + error.message);
    }
  };

  const addDetectedItemToInventory = async (itemName, expiryDate) => {
    if (!userId) {
      toast.error("Please login to add items");
      return;
    }

    try {
      await push(ref(database, `users/${userId}/foodItems`), {
        name: itemName,
        category: "Produce",
        quantity: 1,
        unit: "pcs",
        expiryDate,
        alertEnabled: true,
        addedDate: format(new Date(), "yyyy-MM-dd"),
      });
      await update(ref(database, `users/${userId}/stats`), {
        itemsLogged: increment(1),
      });
      logFoodEvent({
        item_name: itemName,
        category: "Produce",
        action: "added",
        quantity: 1,
        actor_email: user?.email || "",
      });
    } catch (error) {
      toast.error("Failed to add item to inventory: " + error.message);
    }
  };

  const captureAndDetect = async () => {
    if (!videoRef.current || !canvasRef.current) {
      toast.error("Camera not initialized properly");
      return;
    }

    const video = videoRef.current;
    if (!video.videoWidth || !video.videoHeight) {
      toast.error("Camera stream is not ready yet");
      return;
    }

    try {
      setIsProcessing(true);
      const canvas = canvasRef.current;
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;

      const context = canvas.getContext("2d");
      context.drawImage(video, 0, 0, canvas.width, canvas.height);

      const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.8));
      if (!blob) {
        throw new Error("Could not capture image frame");
      }

      const formData = new FormData();
      formData.append("image", blob);

      const response = await axios.post(`${ML_API_URL}/predict`, formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });

      if (response.data.predictions?.length > 0) {
        const detectedItem = response.data.predictions[0];
        setDetectedItems((prev) => [detectedItem, ...prev.slice(0, 4)]);

        const defaultExpiryDate = format(addDays(new Date(), 7), "yyyy-MM-dd");
        await addDetectedItemToInventory(detectedItem.item, defaultExpiryDate);
        toast.success(`Detected and added: ${detectedItem.item}`);
      } else {
        toast.warn("No items detected in image");
      }
    } catch (error) {
      console.error("Detection error:", error);
      toast.error("Error during detection: " + (error.response?.data?.error || error.message));
    } finally {
      setIsProcessing(false);
    }
  };

  const sendExpiryAlerts = useCallback(
    async ({ showEmptyNotice = false } = {}) => {
      if (!userId || !user?.email) {
        toast.error("Sign in with a valid email to send alerts.");
        return;
      }

      const expiringItems = foodItems.filter((item) => {
        if (item.alertEnabled === false) return false;
        const daysLeft = getDaysUntilExpiry(item.expiryDate);
        return daysLeft !== null && daysLeft >= 0 && daysLeft <= 7;
      });

      if (expiringItems.length === 0) {
        if (showEmptyNotice) {
          toast.info("No items with alerts enabled are expiring within 7 days.");
        }
        return;
      }

      try {
        const emailData = {
          to: user.email,
          items: expiringItems.map((item) => ({
            name: item.name,
            expiryDate: formatExpiryDate(item.expiryDate),
            daysLeft: getDaysUntilExpiry(item.expiryDate),
          })),
        };

        const response = await axios.post(`${API_URL}/api/send-expiry-notification`, emailData, {
          headers: { "Content-Type": "application/json" },
        });

        if (response.data.success) {
          toast.success(`Notification sent to ${user.email}`);
        } else {
          throw new Error(response.data.error || "Failed to send notification");
        }
      } catch (error) {
        const serverMsg = error.response?.data?.error || error.message;
        toast.error(`Failed to send notification: ${serverMsg}`);
      }
    },
    [foodItems, user?.email, userId]
  );

  useEffect(() => {
    if (foodItems.length === 0 || !userId || !user?.email || !notificationsEnabled) {
      return;
    }

    let timeoutId;
    const scheduleNextNotification = () => {
      const msUntilNotification = getMillisecondsUntilTime(
        notificationTime.hour,
        notificationTime.minute,
        notificationTime.period
      );

      timeoutId = setTimeout(() => {
        sendExpiryAlerts();
        scheduleNextNotification();
      }, msUntilNotification);
    };

    scheduleNextNotification();
    return () => clearTimeout(timeoutId);
  }, [foodItems.length, notificationTime, notificationsEnabled, sendExpiryAlerts, user?.email, userId]);

  const handleSubmitItem = async (e) => {
    e.preventDefault();
    if (!userId) {
      toast.error("Please login to manage items");
      return;
    }
    if (!newItem.name.trim() || !newItem.quantity || !newItem.expiryDate) {
      toast.error("Please fill in all fields");
      return;
    }

    const parsedQuantity = parseInt(newItem.quantity, 10);
    if (!Number.isFinite(parsedQuantity) || parsedQuantity < 1) {
      toast.error("Quantity must be at least 1");
      return;
    }

    const formattedExpiryDate = format(newItem.expiryDate, "yyyy-MM-dd");

    try {
      if (editingItemId) {
        await update(ref(database, `users/${userId}/foodItems/${editingItemId}`), {
          name: newItem.name.trim(),
          category: newItem.category || "Other",
          quantity: parsedQuantity,
          unit: newItem.unit || "pcs",
          expiryDate: formattedExpiryDate,
          updatedAt: new Date().toISOString(),
        });
        toast.success("Food item updated successfully!");
        setEditingItemId(null);
      } else {
        const newFoodItemRef = push(ref(database, `users/${userId}/foodItems`));
        await set(newFoodItemRef, {
          name: newItem.name.trim(),
          category: newItem.category || "Other",
          quantity: parsedQuantity,
          unit: newItem.unit || "pcs",
          expiryDate: formattedExpiryDate,
          alertEnabled: true,
          addedDate: format(new Date(), "yyyy-MM-dd"),
        });
        await update(ref(database, `users/${userId}/stats`), {
          itemsLogged: increment(1),
        });
        logFoodEvent({
          item_name: newItem.name.trim(),
          category: newItem.category || "Other",
          action: "added",
          quantity: parsedQuantity,
          actor_email: user?.email || "",
        });
        toast.success("Food item added successfully!");
      }

      setNewItem(INITIAL_ITEM_STATE);
    } catch (error) {
      toast.error("Failed to save food item: " + error.message);
    }
  };

  const handleEditClick = (item) => {
    setEditingItemId(item.id);
    setNewItem({
      name: item.name || "",
      category: item.category || "Produce",
      quantity: String(item.quantity ?? ""),
      unit: item.unit || "pcs",
      expiryDate: parseExpiryDate(item.expiryDate),
    });
  };

  const handleCancelEdit = () => {
    setEditingItemId(null);
    setNewItem(INITIAL_ITEM_STATE);
  };

  const handleConsumeItem = async (item) => {
    try {
      await remove(ref(database, `users/${userId}/foodItems/${item.id}`));
      await update(ref(database, `users/${userId}/stats`), {
        itemsConsumed: increment(1),
      });
      logFoodEvent({
        item_name: item.name,
        category: item.category || "Other",
        action: "consumed",
        quantity: Number(item.quantity) || 1,
        actor_email: user?.email || "",
      });
      if (editingItemId === item.id) {
        handleCancelEdit();
      }
      toast.success(`Marked "${item.name}" as used — great job reducing waste!`);
    } catch (error) {
      toast.error("Failed to update item: " + error.message);
    }
  };

  const handleDeleteItem = async (itemId) => {
    try {
      await remove(ref(database, `users/${userId}/foodItems/${itemId}`));
      if (editingItemId === itemId) {
        handleCancelEdit();
      }
      toast.success("Item deleted successfully!");
    } catch (error) {
      toast.error("Failed to delete item: " + error.message);
    }
  };

  const toggleAlert = async (itemId, currentStatus) => {
    try {
      await update(ref(database, `users/${userId}/foodItems/${itemId}`), {
        alertEnabled: !currentStatus,
      });
    } catch (error) {
      toast.error("Failed to update alert setting: " + error.message);
    }
  };

  const handleImageUpload = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const formData = new FormData();
    formData.append("file", file);

    setIsUploadingOcr(true);
    try {
      const response = await fetch(`${ML_API_URL}/upload`, {
        method: "POST",
        body: formData,
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data?.error || "Failed to process image");
      }

      const parsedDate = parseExpiryDate(data.expiry_date);
      if (parsedDate) {
        setNewItem((prev) => ({ ...prev, expiryDate: parsedDate }));
        toast.success("Expiry date extracted successfully!");
      } else {
        toast.error("Could not parse extracted expiry date.");
      }
    } catch (error) {
      toast.error("Failed to process image: " + error.message);
    } finally {
      setIsUploadingOcr(false);
      event.target.value = "";
    }
  };

  const handleNotificationToggle = async (enabled) => {
    if (!userId) return;
    try {
      await update(ref(database, `users/${userId}/preferences`), {
        notifications: enabled,
      });
      setNotificationsEnabled(enabled);
      toast.success(enabled ? "Email notifications enabled" : "Email notifications disabled");
    } catch {
      toast.error("Failed to update notification settings");
    }
  };

  const handleSaveNotificationSchedule = async (selectedTime) => {
    if (!userId) {
      toast.error("Please login to set notifications");
      return false;
    }

    try {
      await update(ref(database, `users/${userId}/preferences`), {
        notifications: true,
        isScheduled: true,
        notificationTime: selectedTime,
      });
      setNotificationsEnabled(true);
      setIsNotificationScheduled(true);
      setNotificationTime(selectedTime);
      toast.success(
        `Notification schedule saved for ${selectedTime.hour}:${selectedTime.minute} ${selectedTime.period}`
      );
      return true;
    } catch (error) {
      console.error("Error saving notification schedule:", error);
      toast.error("Failed to save notification schedule: " + error.message);
      return false;
    }
  };

  return (
    <AppShell
      title="Food Inventory"
      actions={
        <NotificationSettingsDialog
          notificationsEnabled={notificationsEnabled}
          notificationTime={notificationTime}
          isNotificationScheduled={isNotificationScheduled}
          onToggleNotifications={handleNotificationToggle}
          onSaveSchedule={handleSaveNotificationSchedule}
          onSendNow={() => sendExpiryAlerts({ showEmptyNotice: true })}
        />
      }
    >
      <div className="space-y-6">
        <AddItemForm
          newItem={newItem}
          setNewItem={setNewItem}
          editingItemId={editingItemId}
          isUploadingOcr={isUploadingOcr}
          onSubmit={handleSubmitItem}
          onCancelEdit={handleCancelEdit}
          onImageUpload={handleImageUpload}
          onOpenCamera={() => setIsScannerModalOpen(true)}
        />

        <CameraScanner
          open={isScannerModalOpen}
          onOpenChange={setIsScannerModalOpen}
          videoRef={videoRef}
          canvasRef={canvasRef}
          isCameraOpen={isCameraOpen}
          isProcessing={isProcessing}
          detectedItems={detectedItems}
          onStartCamera={startCamera}
          onStopCamera={() => {
            stopCamera();
            toast.info("Camera stopped");
          }}
          onCaptureAndDetect={captureAndDetect}
        />

        <FoodItemsTable
          foodItems={foodItems}
          onEdit={handleEditClick}
          onDelete={handleDeleteItem}
          onConsume={handleConsumeItem}
          onToggleAlert={toggleAlert}
        />
      </div>
      <ToastContainer position="top-right" />
    </AppShell>
  );
}

export default ItemPage;
