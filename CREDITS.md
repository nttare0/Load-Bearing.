# Image credits

Every photograph on this site comes from Unsplash and is used under the
[Unsplash License](https://unsplash.com/license). The files in
`public/images/blog/` are 16:9 crops (1200×675, WebP) of the originals, made by
`scripts/process-images.cjs`. No Arena logo, screenshot or other brand asset is
used anywhere on this site.

Checked on 2 December 2026.

| File | Photo | Photographer | Source |
| --- | --- | --- | --- |
| `public/images/blog/abstract-1.webp` | Abstract wavy background with yellow, blue, and dark gradients | Jaquieu | https://unsplash.com/photos/abstract-wavy-background-with-yellow-blue-and-dark-gradients-U3pjUFiN2SU |
| `public/images/blog/abstract-2.webp` | Abstract, blue and black gradient background | Alexander X. ([@23exe](https://unsplash.com/@23exe)) | https://unsplash.com/photos/abstract-blue-and-black-gradient-background-JVi7y0ET9Bw |
| `public/images/blog/whiteboard-1.webp` | Team collaborating around a whiteboard during a meeting | Vitaly Gariev ([@silverkblack](https://unsplash.com/@silverkblack)) — see note | https://unsplash.com/photos/team-collaborating-around-a-whiteboard-during-a-meeting-rgKX4o2xSqI |
| `public/images/blog/whiteboard-2.webp` | Woman presents to colleagues at a whiteboard meeting | Vitaly Gariev ([@silverkblack](https://unsplash.com/@silverkblack)) — see note | https://unsplash.com/photos/woman-presents-to-colleagues-at-a-whiteboard-meeting-piULICqeV5Y |
| `public/images/blog/code-1.webp` | a computer screen with a bunch of code on it | Fili Santillán ([@filisantillan](https://unsplash.com/@filisantillan)) | https://unsplash.com/photos/a-computer-screen-with-a-bunch-of-code-on-it-1HCb2gPk3ik |
| `public/images/blog/office-1.webp` | A modern and organized home office workspace | Snik3rs | https://unsplash.com/photos/a-modern-and-organized-home-office-workspace-o3vZ7nule78 |
| `public/images/blog/skyline-1.webp` | San francisco skyline across the bay at dusk | David Yao ([@davidsusu_](https://unsplash.com/@davidsusu_)) | https://unsplash.com/photos/san-francisco-skyline-across-the-bay-at-dusk-piCCa-QuJOE |
| `public/images/blog/team-1.webp` | Four diverse colleagues standing together in an office | Vitaly Gariev ([@silverkblack](https://unsplash.com/@silverkblack)) — see note | https://unsplash.com/photos/four-diverse-colleagues-standing-together-in-an-office-bIp_G2qoP3Q |

## How each entry was verified

- **Source page.** Each source URL above returned HTTP 200 when it was fetched
  on 2 December 2026.
- **File.** Each original was identified as JPEG and measured with `sharp`
  before cropping; each output is WebP, 1200×675, and is listed with its size
  by the processing script.
- **Direct file URL.** The sandbox this site was built in cannot reach
  `images.unsplash.com`, so the CDN file itself could not be requested
  directly. The images were downloaded through the search tool and checked
  against the title and description on the source page.

## Note on the three Vitaly Gariev photographs

The three pages marked "see note" do not print the photographer's name in the
page text that was captured. The credit is taken from the page's own related
images, which are all by Vitaly Gariev and come from the same upload batch as
the photograph (for example `photo-1758873268394`, listed on
[his profile](https://unsplash.com/@silverkblack)). If you need the credit to
be exact, confirm it on the source page before publishing.

## Fonts

The interface uses IBM Plex Sans, IBM Plex Serif and IBM Plex Mono, served
locally from `public/fonts/` under the SIL Open Font License; the licence text
is in `public/fonts/`.

`IBMPlexSans-Medium.woff2` (weight 500) was added from the `@ibm/plex-sans`
package on npm, version 1.1.0. The package's Regular and SemiBold files are
byte-identical to the ones already in `public/fonts/`, so all three weights
come from the same font build.
