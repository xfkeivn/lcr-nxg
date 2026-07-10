*** Settings ***
    Documentation        验证 gateway.dbc 中 DoorMsg.DoorFR（右前门）信号值 >= 0
    Library        BuiltIn
    Library        CAN

*** Variables ***

*** Test Cases ***
CAN DoorMsg.DoorFR 信号验证
    [Tags]    can    dbc    gateway    auto
    [Documentation]    验证 gateway.dbc 中 DoorMsg.DoorFR（右前门）信号值 >= 0
    [Setup]    Run Keywords    Log    [TC_CAN_030] 准备 CAN 通道 ${CAN.Ch0}    AND    Log    DBC: gateway.dbc / DoorMsg (0x106)
    [Teardown]    Log    [TC_CAN_030] CAN 信号验证完成
    Log    开始验证 CAN.Gateway.DoorMsg.DoorFR
    Assert Signal    ${CAN.Ch0}    ${CAN.Gateway.DoorMsg}    ${CAN.Gateway.DoorMsg.DoorFR}    >= 0
    Log    CAN.Gateway.DoorMsg.DoorFR 断言通过: >= 0

*** Keywords ***
