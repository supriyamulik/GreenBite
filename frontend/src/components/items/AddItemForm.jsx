import { format } from "date-fns";
import { Calendar as CalendarIcon, Camera, Upload } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { FOOD_CATEGORIES, FOOD_UNITS } from "@/constants/food";

export function AddItemForm({
  newItem,
  setNewItem,
  editingItemId,
  isUploadingOcr,
  isCameraAvailable = false,
  onSubmit,
  onCancelEdit,
  onImageUpload,
  onOpenCamera,
}) {
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle>{editingItemId ? "Edit Food Item" : "Add New Item"}</CardTitle>
        {editingItemId && (
          <Button type="button" variant="ghost" size="sm" onClick={onCancelEdit}>
            Cancel Edit
          </Button>
        )}
      </CardHeader>
      <CardContent>
        <form onSubmit={onSubmit} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            <div className="flex flex-col space-y-1.5">
              <Label htmlFor="name">Name</Label>
              <Input
                id="name"
                placeholder="e.g., Milk, Apples"
                value={newItem.name}
                onChange={(e) => setNewItem({ ...newItem, name: e.target.value })}
                required
              />
            </div>

            <div className="flex flex-col space-y-1.5">
              <Label>Category</Label>
              <Select
                value={newItem.category || "Produce"}
                onValueChange={(value) => setNewItem({ ...newItem, category: value })}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Category" />
                </SelectTrigger>
                <SelectContent>
                  {FOOD_CATEGORIES.map((category) => (
                    <SelectItem key={category} value={category}>
                      {category}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="flex flex-col space-y-1.5">
              <Label htmlFor="quantity">Quantity</Label>
              <div className="flex gap-2">
                <Input
                  id="quantity"
                  type="number"
                  min="1"
                  placeholder="e.g., 2"
                  value={newItem.quantity}
                  onChange={(e) => setNewItem({ ...newItem, quantity: e.target.value })}
                  required
                />
                <Select
                  value={newItem.unit || "pcs"}
                  onValueChange={(value) => setNewItem({ ...newItem, unit: value })}
                >
                  <SelectTrigger className="w-24">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {FOOD_UNITS.map((unit) => (
                      <SelectItem key={unit} value={unit}>
                        {unit}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="flex flex-col space-y-1.5 sm:col-span-2 lg:col-span-2">
              <Label>Expiry Date</Label>
              <Popover>
                <PopoverTrigger asChild>
                  <Button
                    type="button"
                    variant="outline"
                    className="w-full justify-start text-left font-normal"
                  >
                    <CalendarIcon className="mr-2 h-4 w-4" />
                    {newItem.expiryDate ? format(newItem.expiryDate, "PPP") : "Pick a date"}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0">
                  <Calendar
                    mode="single"
                    selected={newItem.expiryDate}
                    onSelect={(date) => setNewItem({ ...newItem, expiryDate: date })}
                  />
                </PopoverContent>
              </Popover>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Button type="submit">{editingItemId ? "Update Item" : "Add Item"}</Button>
            {isCameraAvailable && (
              <Button type="button" variant="outline" onClick={onOpenCamera}>
                <Camera className="mr-2 h-4 w-4" />
                Scan with Camera
              </Button>
            )}
            <Label
              htmlFor="ocr-upload"
              className="inline-flex items-center gap-2 cursor-pointer rounded-md border border-input bg-background px-4 py-2 text-sm font-medium shadow-sm hover:bg-accent hover:text-accent-foreground"
            >
              <Upload className="h-4 w-4" />
              {isUploadingOcr ? "Scanning Date..." : "Scan Expiry Date (OCR)"}
            </Label>
            <Input
              id="ocr-upload"
              type="file"
              accept="image/*"
              className="hidden"
              disabled={isUploadingOcr}
              onChange={onImageUpload}
            />
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
