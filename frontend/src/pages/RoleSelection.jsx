import { useNavigate } from "react-router-dom";
import { User, HandHeart, ShieldCheck } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { ROLES } from "@/constants/roles";

const RoleSelection = () => {
  const navigate = useNavigate();

  const handleRoleSelect = (role) => {
    navigate("/auth", { state: { role } });
  };

  const cards = [
    {
      id: 1,
      role: ROLES.USER,
      label: "User",
      icon: <User size={48} className="text-blue-500" />,
      desc: "Access as an individual user",
    },
    {
      id: 2,
      role: ROLES.NGO,
      label: "NGO",
      icon: <HandHeart size={48} className="text-green-500" />,
      desc: "Access as an NGO representative",
    },
    {
      id: 3,
      role: ROLES.ADMIN,
      label: "Admin",
      icon: <ShieldCheck size={48} className="text-red-500" />,
      desc: "Access as an administrator",
    },
  ];

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-100 px-4">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 max-w-4xl w-full">
        {cards.map((card) => (
          <Card
            className="p-6 flex flex-col items-center justify-center space-y-4 shadow-lg hover:shadow-xl transition cursor-pointer"
            onClick={() => handleRoleSelect(card.role)}
            key={card.id}
          >
            {card.icon}
            <CardContent className="text-center p-0">
              <h2 className="text-xl font-semibold">{card.label}</h2>
              <p className="text-gray-600 text-sm mt-1">{card.desc}</p>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
};

export default RoleSelection;
