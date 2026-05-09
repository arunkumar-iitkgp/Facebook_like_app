import { useState, useEffect } from "react";
import { useAuth } from "@/components/auth-provider";
import { useUpdateUser, getGetMeQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";

export default function Settings() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const updateUser = useUpdateUser();

  const [formData, setFormData] = useState({
    name: "",
    bio: "",
    location: "",
    website: "",
    avatarUrl: "",
    coverUrl: ""
  });

  useEffect(() => {
    if (user) {
      setFormData({
        name: user.name || "",
        bio: user.bio || "",
        location: user.location || "",
        website: user.website || "",
        avatarUrl: user.avatarUrl || "",
        coverUrl: user.coverUrl || ""
      });
    }
  }, [user]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setFormData(prev => ({ ...prev, [e.target.id]: e.target.value }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;

    updateUser.mutate(
      { userId: user.id, data: formData },
      {
        onSuccess: (updatedUser) => {
          queryClient.setQueryData(getGetMeQueryKey(), updatedUser);
          toast({
            title: "Settings saved",
            description: "Your profile has been updated successfully.",
          });
        },
        onError: () => {
          toast({
            variant: "destructive",
            title: "Error",
            description: "Failed to update profile. Please try again.",
          });
        }
      }
    );
  };

  if (!user) return null;

  return (
    <div className="w-full max-w-2xl mx-auto space-y-6">
      <Card className="border-0 shadow-sm">
        <CardHeader>
          <CardTitle>Profile Settings</CardTitle>
          <CardDescription>Update your personal information and how others see you on Connectly.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="space-y-2">
              <Label htmlFor="name">Full Name</Label>
              <Input id="name" value={formData.name} onChange={handleChange} required className="max-w-md bg-secondary/50" />
            </div>
            
            <div className="space-y-2">
              <Label htmlFor="bio">Bio</Label>
              <Textarea 
                id="bio" 
                value={formData.bio} 
                onChange={handleChange} 
                placeholder="Tell people about yourself..."
                className="resize-none h-24 bg-secondary/50"
              />
            </div>
            
            <div className="grid sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="location">Location</Label>
                <Input id="location" value={formData.location} onChange={handleChange} placeholder="City, Country" className="bg-secondary/50" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="website">Website</Label>
                <Input id="website" value={formData.website} onChange={handleChange} placeholder="https://..." type="url" className="bg-secondary/50" />
              </div>
            </div>

            <div className="space-y-4 pt-4 border-t border-border">
              <h3 className="font-medium text-lg">Media</h3>
              <div className="space-y-2">
                <Label htmlFor="avatarUrl">Profile Picture URL</Label>
                <Input id="avatarUrl" value={formData.avatarUrl} onChange={handleChange} placeholder="https://..." type="url" className="bg-secondary/50" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="coverUrl">Cover Photo URL</Label>
                <Input id="coverUrl" value={formData.coverUrl} onChange={handleChange} placeholder="https://..." type="url" className="bg-secondary/50" />
              </div>
            </div>
            
            <div className="pt-4 flex justify-end">
              <Button type="submit" disabled={updateUser.isPending} className="px-8 font-semibold">
                {updateUser.isPending ? "Saving..." : "Save Changes"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
