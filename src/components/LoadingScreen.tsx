import logo from "@/assets/soma-logo-new.png";

interface LoadingScreenProps {
  message?: string;
}

const LoadingScreen = ({ message = "Loading..." }: LoadingScreenProps) => {
  return (
    <div className="min-h-screen w-full flex flex-col items-center justify-center bg-background px-6">
      <div className="flex flex-col items-center gap-4">
        <img
          src={logo}
          alt="SOMA KONNECT"
          className="h-24 w-24 sm:h-28 sm:w-28 object-contain animate-pulse drop-shadow-md"
        />
        <div className="flex items-center gap-2">
          <div className="h-2 w-2 rounded-full bg-primary animate-bounce [animation-delay:-0.3s]" />
          <div className="h-2 w-2 rounded-full bg-primary animate-bounce [animation-delay:-0.15s]" />
          <div className="h-2 w-2 rounded-full bg-primary animate-bounce" />
        </div>
        <p className="text-sm text-muted-foreground">{message}</p>
      </div>
      <p className="absolute bottom-4 text-xs text-muted-foreground/80">
        Powered by <span className="font-medium text-foreground/80">Skavio Technologies</span>
      </p>
    </div>
  );
};

export default LoadingScreen;
