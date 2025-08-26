import React, { useState } from "react";
import { Link, useLocation } from "wouter";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { 
  Home, 
  Upload, 
  Tags, 
  FileText, 
  Menu,
  X,
  Plus,
  UserPlus,
  Copy,
  Users,
  CreditCard,
  DollarSign
} from "lucide-react";
import HouseholdModal from "@/components/modals/household-modal";
import JoinHouseholdModal from "@/components/modals/join-household-modal";
import type { HouseholdWithMembers } from "@shared/schema";

interface NavigationProps {
  households: HouseholdWithMembers[];
  selectedHouseholdId: string;
  onHouseholdChange: (householdId: string) => void;
}

export default function Navigation({ 
  households, 
  selectedHouseholdId, 
  onHouseholdChange 
}: NavigationProps) {
  const [location] = useLocation();
  const { user } = useAuth();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isHouseholdModalOpen, setIsHouseholdModalOpen] = useState(false);
  const [isJoinModalOpen, setIsJoinModalOpen] = useState(false);

  // Auto-select household when user only has one
  React.useEffect(() => {
    if (households.length === 1 && !selectedHouseholdId) {
      onHouseholdChange(households[0].id);
    }
  }, [households, selectedHouseholdId, onHouseholdChange]);

  const handleLogout = () => {
    window.location.href = "/api/logout";
  };

  const getInitials = (firstName?: string, lastName?: string, email?: string) => {
    if (firstName && lastName) {
      return `${firstName[0]}${lastName[0]}`.toUpperCase();
    }
    if (firstName) {
      return firstName.substring(0, 2).toUpperCase();
    }
    if (email) {
      return email.substring(0, 2).toUpperCase();
    }
    return "U";
  };

  const getUserName = () => {
    if (user && typeof user === 'object' && 'firstName' in user && 'lastName' in user && user.firstName && user.lastName) {
      return `${user.firstName} ${user.lastName}`;
    }
    if (user && typeof user === 'object' && 'firstName' in user && user.firstName) {
      return user.firstName;
    }
    return (user && typeof user === 'object' && 'email' in user && user.email) || "Usuario";
  };

  const navigationItems = [
    { path: "/", icon: Home, label: "Dashboard", testId: "link-dashboard" },
    { path: "/upload", icon: Upload, label: "Subir Cartolas", testId: "link-upload" },
    { path: "/files", icon: FileText, label: "Gestión de Archivos", testId: "link-files" },
    { path: "/categories", icon: Tags, label: "Categorías", testId: "link-categories" },
    { path: "/reports", icon: FileText, label: "Reportes", testId: "link-reports" },
    { path: "/members", icon: Users, label: "Miembros", testId: "link-members" },
    { path: "/settlement", icon: DollarSign, label: "Liquidación", testId: "link-settlement" },
    { path: "/accounts", icon: CreditCard, label: "Cuentas", testId: "link-accounts" },
  ];

  return (
    <>
      <nav className="bg-white shadow-sm border-b border-gray-200" data-testid="navigation">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between h-16">
            {/* Logo and main nav */}
            <div className="flex items-center">
              <div className="flex-shrink-0 flex items-center">
                <Home className="h-8 w-8 text-primary-500 mr-3" />
                <h1 className="text-xl font-bold text-gray-900">HappyHome</h1>
              </div>
              
              {/* Desktop navigation */}
              <div className="hidden md:ml-10 md:flex md:space-x-8">
                {navigationItems.map((item) => (
                  <Link 
                    key={item.path} 
                    href={item.path}
                    className={`inline-flex items-center px-1 pt-1 border-b-2 text-sm font-medium transition-colors ${
                      location === item.path
                        ? "border-primary-500 text-primary-600"
                        : "border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300"
                    }`}
                    data-testid={item.testId}
                  >
                    <item.icon className="h-4 w-4 mr-2" />
                    {item.label}
                  </Link>
                ))}
              </div>
            </div>

            {/* Right side */}
            <div className="flex items-center space-x-4">
              {/* Household selector - only show if multiple households */}
              {households.length > 1 ? (
                <div className="relative">
                  <div className="flex items-center space-x-2">
                    <Select value={selectedHouseholdId} onValueChange={onHouseholdChange}>
                      <SelectTrigger className="w-48" data-testid="select-household">
                        <SelectValue placeholder="Seleccionar hogar" />
                      </SelectTrigger>
                      <SelectContent>
                        {households.map((household) => (
                          <SelectItem key={household.id} value={household.id}>
                            {household.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <Button 
                      size="sm" 
                      variant="outline"
                      onClick={() => setIsHouseholdModalOpen(true)}
                      data-testid="button-add-household"
                      title="Crear nuevo hogar"
                    >
                      <Plus className="h-4 w-4" />
                    </Button>
                    <Button 
                      size="sm" 
                      variant="outline"
                      onClick={() => setIsJoinModalOpen(true)}
                      data-testid="button-join-household"
                      title="Unirse a un hogar"
                    >
                      <UserPlus className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              ) : households.length === 1 ? (
                <div className="flex items-center space-x-2">
                  <div className="text-sm text-gray-600 bg-gray-100 px-3 py-1 rounded-md">
                    {households[0].name}
                  </div>
                  <Button 
                    size="sm" 
                    variant="outline"
                    onClick={() => setIsJoinModalOpen(true)}
                    data-testid="button-join-household"
                    title="Unirse a otro hogar"
                  >
                    <UserPlus className="h-4 w-4" />
                  </Button>
                </div>
              ) : null}

              {/* User info */}
              <div className="flex items-center space-x-3">
                <Avatar className="h-8 w-8">
                  <AvatarImage src={
                    (user && typeof user === 'object' && 'profileImageUrl' in user && typeof user.profileImageUrl === 'string') 
                      ? user.profileImageUrl 
                      : ""
                  } alt="Profile" />
                  <AvatarFallback className="bg-primary-500 text-white text-sm">
                    {getInitials(
                      (user && typeof user === 'object' && 'firstName' in user && typeof user.firstName === 'string') ? user.firstName : undefined,
                      (user && typeof user === 'object' && 'lastName' in user && typeof user.lastName === 'string') ? user.lastName : undefined,
                      (user && typeof user === 'object' && 'email' in user && typeof user.email === 'string') ? user.email : undefined
                    )}
                  </AvatarFallback>
                </Avatar>
                <div className="hidden md:block">
                  <p className="text-sm text-gray-700" data-testid="text-user-name">
                    {getUserName() as string}
                  </p>
                </div>
                <Button 
                  variant="ghost" 
                  size="sm" 
                  onClick={handleLogout}
                  data-testid="button-logout"
                >
                  Salir
                </Button>
              </div>

              {/* Mobile menu button */}
              <button 
                className="md:hidden p-2 rounded-md text-gray-500 hover:text-gray-700"
                onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
                data-testid="button-mobile-menu"
              >
                {isMobileMenuOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
              </button>
            </div>
          </div>
        </div>

        {/* Mobile menu */}
        {isMobileMenuOpen && (
          <div className="md:hidden bg-white border-t border-gray-200" data-testid="mobile-menu">
            <div className="px-2 pt-2 pb-3 space-y-1">
              {navigationItems.map((item) => (
                <Link 
                  key={item.path} 
                  href={item.path}
                  className={`block px-3 py-2 rounded-md text-base font-medium transition-colors ${
                    location === item.path
                      ? "bg-primary-50 text-primary-700"
                      : "text-gray-500 hover:text-gray-700 hover:bg-gray-50"
                  }`}
                  onClick={() => setIsMobileMenuOpen(false)}
                  data-testid={`${item.testId}-mobile`}
                >
                  <div className="flex items-center">
                    <item.icon className="h-5 w-5 mr-3" />
                    {item.label}
                  </div>
                </Link>
              ))}
            </div>
          </div>
        )}
      </nav>

      <HouseholdModal 
        isOpen={isHouseholdModalOpen}
        onClose={() => setIsHouseholdModalOpen(false)}
      />
      <JoinHouseholdModal
        open={isJoinModalOpen}
        onOpenChange={setIsJoinModalOpen}
      />
    </>
  );
}
