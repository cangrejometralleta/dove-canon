# Providers

- A provider is an interface the core declares  
  and something outside fulfils.
- The core depends on the shape.  
  Never on the library behind it.
- Name the provider after the business need,  
  never after the vendor.  
  StudentStore, not GormRepository.
- One struct may fulfil several providers.  
  One provider must never leak its vendor.
- The consumer declares the provider it needs,  
  small, and next to the code that calls it.  
  The composition is the one place that joins them.
- Comment each provider with the URL  
  of the contract it wraps.  
  A reader should not have to search.
- Count the packages that import a vendor.  
  If the count grows past one, the provider failed.
- The word collides with Angular, NestJS and Terraform,  
  where a provider is a registered dependency.  
  Here it is a port.
