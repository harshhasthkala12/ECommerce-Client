import React from "react";
import { Heart, Gift, Palette } from "lucide-react";

export const metadata = {
  title: "About Us | Harsh Hasthkala",
  description: "Discover the perfect personalized gifts for your loved ones! At your doorstep to bring joy to every special occasion",
};
const AboutUs = () => {
  return (
    <div className="bg-[#ffffff] text-black py-16 px-4">
      <div className="max-w-4xl mx-auto">
        {/* Header Section */}
        <h1 className="font-serif text-5xl font-extrabold text-center mb-8 text-[#bd1818] shadow-text">About Us</h1>
        <p className="text-xl text-center mb-12 leading-relaxed">
          Harsh Hasthkala is a brand with skilled artisans, passionate and creative people who blend their art into beautiful masterpieces. We create with expertise and love, 
          granting your special moments 100 years with emotions, time, and love intact.
        </p>

        {/* Art Vibe Section */}
        <div className="bg-[#FFE5E5] p-8 rounded-lg shadow-lg backdrop-blur-sm mb-12">
          <div className="flex items-center justify-center mb-6">
            <Palette size={40} className="text-[#bd1818] mr-4" />
            <h2 className="font-serif font-bold text-3xl text-center text-[#bd1818]">
              Dive Into the Vibe of the Art
            </h2>
          </div>
          <p className="text-lg text-center">
            Live moments with the same energy and affection that you had at that very moment.
          </p>
        </div>

        {/* Brand Philosophy Section */}
        <div className="bg-[#FFE5E5] p-8 rounded-lg shadow-lg backdrop-blur-sm mb-12">
          <div className="flex items-center justify-center mb-6">
            <Gift size={40} className="text-[#bd1818] mr-4" />
            <h3 className="font-serif font-bold text-3xl text-center text-[#bd1818]">
              The Perfect Gift with Perfect Craft
            </h3>
          </div>
          <p className="text-lg text-center leading-relaxed">
            Our brand is known for its beautiful and affordable gifts. We stand out with our unique practice of offering the perfect gift with the perfect craft. 
            Built with love for gifts, our vision is to spread love through our special gift hampers to your special ones.
          </p>
        </div>

        {/* Closing Section */}
        <div className="text-center mt-16">
          <div className="flex items-center justify-center mb-6">
            <Heart size={40} className="text-[#bd1818] mr-4" />
            <h4 className="font-serif font-bold text-3xl text-[#bd1818] shadow-text">Spread the Love, One Gift at a Time</h4>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AboutUs;

// Add this to your global CSS or in a style tag in your component
const styles = `
  .shadow-text {
    text-shadow: 2px 2px 4px rgba(0, 0, 0, 0.3);
  }
`;