*** Settings ***
    Documentation        验证 gateway.dbc 中 SeatMsg.SeatHeatFR（右前座椅加热）信号值 >= 0
    Library        BuiltIn
    Library        CAN

*** Variables ***

*** Test Cases ***
CAN SeatMsg.SeatHeatFR 信号验证
    [Tags]    can    dbc    gateway    auto
    [Documentation]    验证 gateway.dbc 中 SeatMsg.SeatHeatFR（右前座椅加热）信号值 >= 0
    [Setup]    Run Keywords    Log    [TC_CAN_058] 准备 CAN 通道 ${CAN.Ch0}    AND    Log    DBC: gateway.dbc / SeatMsg (0x10D)
    [Teardown]    Log    [TC_CAN_058] CAN 信号验证完成
    Log    开始验证 CAN.Gateway.SeatMsg.SeatHeatFR
    Assert Signal    ${CAN.Ch0}    ${CAN.Gateway.SeatMsg}    ${CAN.Gateway.SeatMsg.SeatHeatFR}    >= 0
    Log    CAN.Gateway.SeatMsg.SeatHeatFR 断言通过: >= 0

*** Keywords ***
