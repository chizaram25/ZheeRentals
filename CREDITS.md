# Photo sources

Every photo is from Pexels, cropped, some with the number plate blurred:

- `samples/photos/7-series-side.jpg`: https://www.pexels.com/photo/bmw-7-series-m-sport-with-20-inch-wheels-27489640/
- `samples/photos/7-series-airfield.jpg`: https://www.pexels.com/photo/bmw-7er-28284095/
- `samples/photos/continental-front.jpg`: https://www.pexels.com/photo/bentley-audi-17338596/
- `samples/photos/a8-front.jpg`: https://www.pexels.com/photo/a-black-audi-a8-parked-on-the-side-of-the-road-in-mountains-16520979/
- `samples/photos/g-class-street.jpg`: https://www.pexels.com/photo/mercedes-benz-g-class-parked-on-the-side-of-a-street-in-a-city-23230765/
- `samples/photos/g-class-studio.jpg`: https://www.pexels.com/photo/black-mercedes-benz-g-class-14445435/
- `samples/photos/g-class-side.jpg`: https://www.pexels.com/photo/black-mercedes-g-class-15446647/
- `samples/photos/range-rover-front.jpg`: https://www.pexels.com/photo/luxury-suv-modern-range-rover-vogue-in-urban-setting-36646943/
- `samples/photos/range-rover-rear.jpg`: https://www.pexels.com/photo/sleek-range-rover-suv-on-urban-street-36646945/
- `samples/photos/v-class-front.jpg`: https://www.pexels.com/photo/black-mercedes-v-class-parked-by-the-sidewalk-with-the-side-door-open-17455633/
- `samples/photos/flying-spur.jpg`: https://www.pexels.com/photo/bentley-classic-car-parked-on-the-road-11288838/
- `samples/photos/continental-orange.jpg`: https://www.pexels.com/photo/orange-bentley-continental-gt-13474778/
- `samples/photos/sport-black.jpg`: https://www.pexels.com/photo/black-land-rover-range-river-sport-svr-17252045/
- `samples/photos/sport-white.jpg`: https://www.pexels.com/photo/luxury-suv-by-waterfront-at-sunrise-28496683/
- `samples/photos/land-cruiser-red.jpg`: https://www.pexels.com/photo/parked-toyota-land-cruiser-18029607/
- `samples/photos/land-cruiser-black.jpg`: https://www.pexels.com/photo/three-toyota-land-cruiser-18029645/
- `samples/photos/ghost-black.jpg`: https://www.pexels.com/photo/rolls-royce-ghost-the-epitome-of-luxury-and-class-28374850/
- `samples/photos/wraith.jpg`: https://www.pexels.com/photo/blue-rolls-royce-wraith-16052837/
- `samples/photos/prado.jpg`: https://www.pexels.com/photo/photo-of-a-suv-toyota-car-11114271/
- `driver-door.jpg`: https://www.pexels.com/photo/8425056/
- `samples/photos/sclass-studio.jpg`: https://www.pexels.com/photo/18369292/
- `samples/photos/sclass-studio-high.jpg`: https://www.pexels.com/photo/18369291/
- `samples/photos/sclass-grille.jpg`: https://www.pexels.com/photo/31040150/
- `samples/photos/sclass-wedding.jpg`: https://www.pexels.com/photo/37828108/
- `samples/photos/ghost-alley.jpg`: https://www.pexels.com/photo/3764984/
- `samples/photos/ghost-profile.jpg`: https://www.pexels.com/photo/3764986/
- `occ-wedding.jpg`: https://www.pexels.com/photo/33737505/
- `occ-graduation.jpg`: https://www.pexels.com/photo/31437216/
- `occ-vip.jpg`, `x-carpet.jpg`: https://www.pexels.com/photo/39983767/
- `occ-photoshoot.jpg`: https://www.pexels.com/photo/11091668/
- `x-decor.jpg`: https://www.pexels.com/photo/37828110/
- `x-champagne.jpg`: https://www.pexels.com/photo/6960140/
- `x-photo.jpg`: https://www.pexels.com/photo/15380336/

## Home page video

`src/video/` is cut from three free Pexels videos by Pavel Danilyuk:

- https://www.pexels.com/video/man-wearing-a-gray-suit-waiting-outside-his-car-8344923/
- https://www.pexels.com/video/a-man-getting-out-of-a-luxury-car-8344926/
- https://www.pexels.com/video/a-man-opening-the-car-door-for-his-boss-8344927/

## Glass buttons

The look of the buttons is based on [OneKit UI](https://onekitui.com)'s glass button, redrawn in CSS.

## Sign-in and sign-up forms

The forms are adapted from [OneKit UI](https://onekitui.com)'s Sign in and Sign up form blocks, rebuilt here in `src/Field.tsx` without its libraries. Its licence:

> MIT License
>
> Copyright (c) 2026 Muhammed Abiodun
>
> Permission is hereby granted, free of charge, to any person obtaining a copy
> of this software and associated documentation files (the "Software"), to deal
> in the Software without restriction, including without limitation the rights
> to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
> copies of the Software, and to permit persons to whom the Software is
> furnished to do so, subject to the following conditions:
>
> The above copyright notice and this permission notice shall be included in all
> copies or substantial portions of the Software.
>
> THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
> IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
> FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
> AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
> LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
> OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
> SOFTWARE.

## Map

Street map tiles come from OpenStreetMap (https://www.openstreetmap.org/copyright). The driving routes in `src/map/areas/` were worked out once with the OSRM demo server, from OpenStreetMap data.
