import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";

const NotFound = ({
  title = "404 - Page Not Found",
  message = "The page you are looking for does not exist or has been moved.",
}) => {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-background px-4 text-center space-y-4">
      <div className="text-6xl">🍃</div>
      <h1 className="text-3xl sm:text-4xl font-bold text-foreground">{title}</h1>
      <p className="text-muted-foreground max-w-md">{message}</p>
      <Button asChild>
        <Link to="/">Go Back Home</Link>
      </Button>
    </div>
  );
};

export default NotFound;
