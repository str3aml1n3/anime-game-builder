# Rigging

1. Joints are measured on the finished mesh, in the middle of the limb; elbows and knees slightly bent so they know which way to go. 15 finger joints per hand.
2. Skeleton: hips, spine, chest, neck, head; shoulder, upper arm, lower arm, hand; thigh, shin, foot, toe; chains for hair, skirt and bow.
3. Weights are smooth functions of the position along a limb. At most four bones per point. Hips and shoulders need the widest transition.
4. Part by part: skin and cloth share the body's weights, hard gear hangs on one bone, hair and skirt have their own chains.
5. Limits: every joint gets a range. Springs get a limit too, so a jump does not fling a skirt over the head.
6. Colliders or limits keep hair outside the arms and the skirt outside the legs.
7. Proportion sliders move the joints with the mesh. The movement is worked out afterwards, never scaled.

**Check**
- [ ] One bone at a time to its limit: shoulder up, forward, back; elbow, wrist, hip, knee, neck
- [ ] Elbow and knee keep their width when bent, wrist when turned
- [ ] Nothing left behind (a point with a wrong bone shows as a spike)
- [ ] `motion.js` in run and dance: no arm through hair, no leg through the skirt
- [ ] Smallest and tallest figure walk with feet on the ground
- [ ] `export.js`: the saved file moves the same

Forearm: three helper joints on the lower arm's own joint (`twist()` in model.js) share the turn between elbow, middle and wrist ([four lose almost no volume](https://x.com/Studio_BUKIYA/status/1744110979129192705)). To do: [a helper at the elbow keeps it pointed](https://x.com/Studio_BUKIYA/status/1748972828697972967).

Sources also: [measured joints, a skeleton coloured by part, weights from a solid copy](https://x.com/theparuchh/status/2120575541107478546).
