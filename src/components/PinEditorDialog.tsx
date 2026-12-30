import { useState, type FormEvent } from "react";
import { Trash2 } from "lucide-react";
import { CATEGORIES, isCategory, type Category } from "@/lib/circuit";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export interface PinDraft {
  name: string;
  category: Category;
  rating: string;
}

interface Props {
  mode: "add" | "edit";
  initial: PinDraft;
  onSave: (draft: PinDraft) => void;
  onDelete?: () => void;
  onClose: () => void;
}

export function PinEditorDialog({ mode, initial, onSave, onDelete, onClose }: Props) {
  const [name, setName] = useState(initial.name);
  const [category, setCategory] = useState<Category>(initial.category);
  const [rating, setRating] = useState(initial.rating);
  const trimmed = name.trim();

  function submit(e: FormEvent) {
    e.preventDefault();
    if (!trimmed) return;
    onSave({ name: trimmed, category, rating: rating.trim() });
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md">
        <form onSubmit={submit} className="grid gap-4">
          <DialogHeader>
            <DialogTitle className="font-display">
              {mode === "add" ? "Add a pin" : "Edit pin"}
            </DialogTitle>
            <DialogDescription>
              {mode === "add"
                ? "Name the part you tapped so it shows up on the board and in the list."
                : "Rename this part, change its type, or remove the pin."}
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-2">
            <Label htmlFor="pin-name">Component name</Label>
            <Input
              id="pin-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. 7805 voltage regulator"
              maxLength={80}
              autoFocus
            />
          </div>

          <div className="grid gap-2">
            <Label htmlFor="pin-category">Category</Label>
            <Select value={category} onValueChange={(v) => isCategory(v) && setCategory(v)}>
              <SelectTrigger id="pin-category">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {CATEGORIES.map((c) => (
                  <SelectItem key={c} value={c}>
                    {c}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="grid gap-2">
            <Label htmlFor="pin-rating">Rating / marking (optional)</Label>
            <Input
              id="pin-rating"
              value={rating}
              onChange={(e) => setRating(e.target.value)}
              placeholder="e.g. 5 V, 1 A"
              maxLength={120}
            />
          </div>

          <DialogFooter className="gap-2 sm:justify-between">
            {onDelete ? (
              <Button type="button" variant="outline" onClick={onDelete}>
                <Trash2 />
                Remove pin
              </Button>
            ) : (
              <span />
            )}
            <div className="flex flex-col-reverse gap-2 sm:flex-row">
              <Button type="button" variant="ghost" onClick={onClose}>
                Cancel
              </Button>
              <Button type="submit" disabled={!trimmed}>
                {mode === "add" ? "Add pin" : "Save"}
              </Button>
            </div>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
